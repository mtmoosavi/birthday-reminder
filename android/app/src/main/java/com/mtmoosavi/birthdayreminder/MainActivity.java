package com.mtmoosavi.birthdayreminder;

import com.getcapacitor.BridgeActivity;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(PeopleContactsPlugin.class);
        registerPlugin(BackupDocumentsPlugin.class);
        registerPlugin(DriveBackupPlugin.class);
        registerPlugin(StoreBillingPlugin.class);
        registerPlugin(TodayWidgetPlugin.class);
        super.onCreate(savedInstanceState);

        // Let content use the full display. System bars remain available on a
        // swipe and automatically recede, while Android continues to own Back
        // and the keyboard.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }
}
