use single_instance::SingleInstance;
use tauri::{Manager, menu::{MenuBuilder, MenuItemBuilder}, tray::TrayIconBuilder};

#[tauri::command]
fn quit_app() {
    std::process::exit(0);
}

#[tauri::command]
fn open_settings(app: tauri::AppHandle) {
    // 설정 윈도우가 이미 열려있는지 확인
    if let Some(settings_window) = app.get_webview_window("settings") {
        settings_window.set_focus().unwrap();
        return;
    }

    // 설정 윈도우 생성
    let settings_window = tauri::WebviewWindowBuilder::new(
        &app,
        "settings",
        tauri::WebviewUrl::App("settings.html".into())
    )
    .title("설정")
    .inner_size(600.0, 650.0)
    .center()
    .resizable(false)
    .build()
    .unwrap();

    settings_window.show().unwrap();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let instance = SingleInstance::new("Mulmi Guard").unwrap();
    if !instance.is_single() {
        std::process::exit(1);
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let window = app.get_webview_window("main").unwrap();
            window.set_ignore_cursor_events(true).unwrap();
            
            // 투명 배경이 준비된 후 윈도우 표시
            std::thread::sleep(std::time::Duration::from_millis(100));
            window.show().unwrap();

            // 트레이 메뉴 생성
            let settings_item = MenuItemBuilder::with_id("settings", "설정").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "종료").build(app)?;
            
            let menu = MenuBuilder::new(app)
                .items(&[&settings_item, &quit_item])
                .build()?;

            // 트레이 아이콘 생성
            let _tray = TrayIconBuilder::with_id("main-tray")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .tooltip("Mulmi Guard")
                .on_menu_event(|app, event| {
                    match event.id.as_ref() {
                        "settings" => {
                            let app_handle = app.app_handle().clone();
                            open_settings(app_handle);
                        }
                        "quit" => {
                            std::process::exit(0);
                        }
                        _ => {}
                    }
                })
                .build(app)?;
            
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![quit_app, open_settings])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
