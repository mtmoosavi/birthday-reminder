package com.mtmoosavi.birthdayreminder;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(PeopleContactsPlugin.class);
        registerPlugin(BackupDocumentsPlugin.class);
        registerPlugin(DriveBackupPlugin.class);
        registerPlugin(StoreBillingPlugin.class);
        registerPlugin(TodayWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
