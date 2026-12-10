# Brain

App de desktop para despejar ideias e deixar uma IA organizar: notas com ligações `[[Título]]`, grafo visual e planner semanal. Visual: conceito M2 "Grafo em destaque".

## Rodar no Mac

Precisa de Node 20+ e Rust (https://rustup.rs). Na pasta do projeto:

```bash
npm install
npm run tauri dev      # abre o app em modo desenvolvimento
npm run tauri build    # gera o app instalável em src-tauri/target/release/bundle
```

Só para ver a interface no navegador: `npm run dev` e abra http://localhost:1420.

## O que tem

- **Início:** grafo vivo na faixa escura, caixa de ideias, semana com progresso do dia, "Organizado pela IA" e uma nota "do fundo da memória" por dia.
- **Grafo:** física em tempo real. Arraste nós (eles ficam presos onde você soltar, Alt+clique solta), roda do mouse dá zoom, clique duplo abre a nota. Painel Física com estilos Calmo, Galáxia e Cacho, botões Chacoalhar e Centralizar, busca de nó.
- **Notas:** modo Editar e Ler (markdown com [[ligações]] clicáveis), seletor para ligar notas.
- **Planner:** semana com tarefas e eventos; zerar o dia solta confete.
- **Ajustes:** nome, tema claro/escuro/sistema, cor de destaque, animações, sons e volume, chave da IA, backup (exportar/importar) e apagar tudo.
- **Paleta ⌘K:** busca notas, troca de tela, muda tema e captura ideias. Atalhos ⌘1 a ⌘5 e ⌘N.
- **Sons:** todos sintetizados na hora (Web Audio), sem arquivos.

## IA

Clique na engrenagem da tela Início e cole uma chave da API da Anthropic (console.anthropic.com). Ela fica salva só neste computador. Sem chave, o Brain organiza de um jeito simples (detecta "amanhã", dias da semana e horários), sem IA.

O modelo usado é `claude-opus-5-5` com esforço baixo, para responder rápido. Cada ideia vira:

- **nota** (título, área, tags, texto e ligações com notas que já existem),
- **tarefa** (com ou sem dia), ou
- **evento** (com dia e horário), que vai para o planner.

## Onde ficam os dados

Por enquanto no armazenamento local do app (localStorage da janela). Próximo passo sugerido: salvar cada nota como arquivo `.md` numa pasta, no estilo Obsidian.

## Estrutura

- `src/views`: Início, Notas, Grafo, Planner
- `src/components`: grafo (d3-force), semana, menu inferior, captura
- `src/lib`: dados (`store.ts`), IA (`ai.ts`), datas
- `src-tauri`: casca de desktop (Tauri 2)
