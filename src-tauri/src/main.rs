// Evita abrir um terminal extra no Windows em release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    brain_lib::run()
}
