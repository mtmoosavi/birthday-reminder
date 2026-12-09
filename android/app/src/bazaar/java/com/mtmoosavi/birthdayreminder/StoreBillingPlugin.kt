package com.mtmoosavi.birthdayreminder

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import ir.cafebazaar.poolakey.Connection
import ir.cafebazaar.poolakey.ConnectionState
import ir.cafebazaar.poolakey.Payment
import ir.cafebazaar.poolakey.config.PaymentConfiguration
import ir.cafebazaar.poolakey.config.SecurityCheck
import ir.cafebazaar.poolakey.entity.PurchaseState
import ir.cafebazaar.poolakey.request.PurchaseRequest
import java.util.UUID

@CapacitorPlugin(name = "StoreBilling")
class StoreBillingPlugin : Plugin() {
    private val products = listOf("notes", "tasks", "habits", "lists", "full_version")
    private var payment: Payment? = null
    private var connection: Connection? = null
    private var busy = false

    private fun withBilling(call: PluginCall, action: (Payment) -> Unit) {
        activity.runOnUiThread {
            if (BuildConfig.STORE_PUBLIC_KEY.isEmpty()) { call.reject("billing_not_configured"); return@runOnUiThread }
            if (busy) { call.reject("billing_busy"); return@runOnUiThread }
            busy = true
            try {
                val current = payment ?: Payment(context, PaymentConfiguration(localSecurityCheck = SecurityCheck.Enable(rsaPublicKey = BuildConfig.STORE_PUBLIC_KEY))).also { payment = it }
                if (connection?.getState() == ConnectionState.Connected) {
                    action(current)
                } else {
                    connection?.disconnect()
                    connection = current.connect {
                        connectionSucceed { action(current) }
                        connectionFailed { busy = false; call.reject("billing_unavailable") }
                        disconnected { connection = null }
                    }
                }
            } catch (exception: Exception) { busy = false; call.reject("billing_unavailable", exception) }
        }
    }

    @PluginMethod
    fun inventory(call: PluginCall) {
        withBilling(call) { current ->
            current.getPurchasedProducts {
                querySucceed { purchases ->
                    val owned = JSObject()
                    products.forEach { sku ->
                        val purchased = purchases.any { it.productId == sku && it.packageName == context.packageName && it.purchaseState == PurchaseState.PURCHASED }
                        owned.put(sku, purchased)
                        if (sku == "full_version") TodayWidgetPlugin.cacheFullVersion(context, purchased)
                    }
                    fun resolve(prices: JSObject) {
                        busy = false
                        call.resolve(JSObject().put("owned", owned).put("prices", prices))
                    }
                    current.getInAppSkuDetails(products) {
                        getSkuDetailsSucceed { details ->
                            val prices = JSObject()
                            details.filter { products.contains(it.sku) }.forEach { prices.put(it.sku, it.price) }
                            resolve(prices)
                        }
                        getSkuDetailsFailed { resolve(JSObject()) }
                    }
                }
                queryFailed { busy = false; call.reject("inventory_unavailable") }
            }
        }
    }

    @PluginMethod
    fun purchase(call: PluginCall) {
        val sku = call.getString("sku", "") ?: ""
        if (!products.contains(sku)) { call.reject("invalid_product"); return }
        withBilling(call) { current ->
            val payload = UUID.randomUUID().toString()
            current.purchaseProduct(activity.activityResultRegistry, PurchaseRequest(productId = sku, payload = payload)) {
                purchaseSucceed { result ->
                    busy = false
                    if (result.productId != sku || result.payload != payload || result.packageName != context.packageName || result.purchaseState != PurchaseState.PURCHASED) call.reject("purchase_unsuccessful")
                    else {
                        if (sku == "full_version") TodayWidgetPlugin.cacheFullVersion(context, true)
                        call.resolve(JSObject().put("sku", sku))
                    }
                }
                failedToBeginFlow { busy = false; call.reject("purchase_unsuccessful") }
                purchaseCanceled { busy = false; call.reject("purchase_cancelled") }
                purchaseFailed { busy = false; call.reject("purchase_unsuccessful") }
            }
        }
    }

    override fun handleOnDestroy() {
        connection?.disconnect()
        connection = null
    }
}
