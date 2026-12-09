package com.mtmoosavi.birthdayreminder;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import ir.myket.billingclient.IabHelper;
import ir.myket.billingclient.util.Inventory;
import ir.myket.billingclient.util.Purchase;
import ir.myket.billingclient.util.SkuDetails;

@CapacitorPlugin(name = "StoreBilling")
public class StoreBillingPlugin extends Plugin {
    private static final List<String> PRODUCTS = Arrays.asList("notes", "tasks", "habits", "lists", "full_version");
    private IabHelper helper;
    private boolean busy;

    private void withBilling(PluginCall call, Runnable action) {
        if (BuildConfig.STORE_PUBLIC_KEY.isEmpty()) { call.reject("billing_not_configured"); return; }
        if (busy) { call.reject("billing_busy"); return; }
        busy = true;
        if (helper != null) { action.run(); return; }
        try {
            helper = new IabHelper(getContext(), BuildConfig.STORE_PUBLIC_KEY);
            helper.startSetup(result -> {
                if (!result.isSuccess()) { helper.dispose(); helper = null; busy = false; call.reject("billing_unavailable"); return; }
                action.run();
            });
        } catch (Exception exception) { helper = null; busy = false; call.reject("billing_unavailable", exception); }
    }

    private JSObject inventoryResult(Inventory inventory) {
        JSObject result = new JSObject();
        JSObject owned = new JSObject();
        JSObject prices = new JSObject();
        for (String sku : PRODUCTS) {
            Purchase purchase = inventory.getPurchase(sku);
            boolean purchased = purchase != null && purchase.getPurchaseState() == 0 && getContext().getPackageName().equals(purchase.getPackageName());
            owned.put(sku, purchased);
            if ("full_version".equals(sku)) TodayWidgetPlugin.cacheFullVersion(getContext(), purchased);
            SkuDetails details = inventory.getSkuDetails(sku);
            if (details != null) prices.put(sku, details.getPrice());
        }
        result.put("owned", owned);
        result.put("prices", prices);
        return result;
    }

    @PluginMethod
    public void inventory(PluginCall call) {
        withBilling(call, () -> {
            try {
                helper.queryInventoryAsync(true, PRODUCTS, (result, inventory) -> {
                    busy = false;
                    if (!result.isSuccess() || inventory == null) { call.reject("inventory_unavailable"); return; }
                    call.resolve(inventoryResult(inventory));
                });
            } catch (Exception exception) { busy = false; call.reject("inventory_unavailable", exception); }
        });
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String sku = call.getString("sku", "");
        if (!PRODUCTS.contains(sku)) { call.reject("invalid_product"); return; }
        withBilling(call, () -> {
            String payload = UUID.randomUUID().toString();
            try {
                helper.launchPurchaseFlow(getActivity(), sku, (result, purchase) -> {
                    busy = false;
                    if (!result.isSuccess() || purchase == null || purchase.getPurchaseState() != 0 || !sku.equals(purchase.getSku()) || !payload.equals(purchase.getDeveloperPayload()) || !getContext().getPackageName().equals(purchase.getPackageName())) { call.reject("purchase_unsuccessful"); return; }
                    if ("full_version".equals(sku)) TodayWidgetPlugin.cacheFullVersion(getContext(), true);
                    JSObject response = new JSObject();
                    response.put("sku", sku);
                    call.resolve(response);
                }, payload);
            } catch (Exception exception) { busy = false; call.reject("purchase_unsuccessful", exception); }
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (helper != null) { helper.dispose(); helper = null; }
    }
}
