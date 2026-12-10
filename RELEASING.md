# Como sai uma versão nova

1. Suba o número da versão em `package.json`, `src-tauri/tauri.conf.json` e `src-tauri/Cargo.toml` (ex.: 0.3.0 → 0.4.0).
2. Faça commit e envie para a branch `main`. A mudança em `tauri.conf.json` dispara a automação, que cria a tag `v0.4.0` sozinha.
3. O GitHub Actions ("Publicar versão") gera o app para Mac, assina a atualização e publica no Releases com o `latest.json`.
4. O Brain instalado confere ao abrir (e a cada 6 horas), mostra o aviso "Brain 0.4.0 chegou" e se atualiza com um clique.

A chave privada que assina as atualizações fica no segredo `TAURI_SIGNING_PRIVATE_KEY` do repositório. Se ela se perder, o app instalado não aceita mais atualizações e precisa ser reinstalado uma vez com uma chave nova.
