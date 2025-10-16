use serde::{Deserialize, Serialize};
use single_instance::SingleInstance;
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::TrayIconBuilder,
    Emitter, Listener, Manager,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Position {
    x: f64,
    y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct OverlaySettings {
    color: String,
    opacity: f64,
    #[serde(rename = "cornerSize")]
    corner_size: f64,
    #[serde(rename = "centerLength")]
    center_length: f64,
    #[serde(rename = "lineThickness")]
    line_thickness: f64,
    positions: Positions,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Positions {
    #[serde(rename = "topLeft")]
    top_left: Position,
    #[serde(rename = "topRight")]
    top_right: Position,
    #[serde(rename = "bottomLeft")]
    bottom_left: Position,
    #[serde(rename = "bottomRight")]
    bottom_right: Position,
    center: Position,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Preset {
    id: String,
    name: String,
    settings: OverlaySettings,
}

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
        tauri::WebviewUrl::App("settings.html".into()),
    )
    .title("설정")
    .inner_size(600.0, 650.0)
    .center()
    .resizable(false)
    .build()
    .unwrap();

    settings_window.show().unwrap();
}

#[tauri::command]
fn apply_preset(app: tauri::AppHandle, preset: Preset) {
    // 메인 윈도우에 프리셋 설정 적용
    if let Some(main_window) = app.get_webview_window("main") {
        let _ = main_window.emit("settings-updated", preset.settings.clone());
    }

    // 설정 윈도우가 열려있으면 설정 창도 업데이트
    if let Some(settings_window) = app.get_webview_window("settings") {
        let _ = settings_window.emit("preset-applied", preset.settings);
    }
}

fn update_tray_menu(
    app: &tauri::AppHandle,
    presets: Vec<Preset>,
) -> Result<(), Box<dyn std::error::Error>> {
    let settings_item = MenuItemBuilder::with_id("settings", "설정").build(app)?;
    let quit_item = MenuItemBuilder::with_id("quit", "종료").build(app)?;

    let mut menu_builder = MenuBuilder::new(app).item(&settings_item);

    // 프리셋이 있으면 구분선과 프리셋 메뉴 추가
    if !presets.is_empty() {
        menu_builder = menu_builder.separator();

        for preset in presets.iter() {
            let preset_item =
                MenuItemBuilder::with_id(format!("preset_{}", preset.id), &preset.name)
                    .build(app)?;
            menu_builder = menu_builder.item(&preset_item);
        }

        menu_builder = menu_builder.separator();
    }

    let menu = menu_builder.item(&quit_item).build()?;

    // 트레이 아이콘 업데이트
    if let Some(tray) = app.tray_by_id("main-tray") {
        tray.set_menu(Some(menu))?;
    }

    Ok(())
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

            // 초기 트레이 메뉴 생성 (프리셋 없음)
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
                .on_menu_event(move |app, event| {
                    let event_id = event.id.as_ref();

                    if event_id == "settings" {
                        let app_handle = app.app_handle().clone();
                        open_settings(app_handle);
                    } else if event_id == "quit" {
                        std::process::exit(0);
                    } else if event_id.starts_with("preset_") {
                        // 프리셋 ID 추출 및 적용
                        let preset_id = event_id.strip_prefix("preset_").unwrap();

                        // localStorage에서 프리셋 목록 가져오기
                        if let Some(main_window) = app.get_webview_window("main") {
                            let _ = main_window.emit("apply-preset-by-id", preset_id);
                        }
                    }
                })
                .build(app)?;

            // 프리셋 업데이트 이벤트 리스너
            let app_handle_for_event = app.handle().clone();
            app.listen("presets-updated", move |event| {
                if let Ok(presets) = serde_json::from_str::<Vec<Preset>>(event.payload()) {
                    let _ = update_tray_menu(&app_handle_for_event, presets);
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            quit_app,
            open_settings,
            apply_preset
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
