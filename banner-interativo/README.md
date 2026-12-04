# Omilia — Hero interativo (versão independente / WordPress + Elementor)

Banner "Cada conversa. Mais inteligência. Melhores experiências." com a soundwave da Omilia
desenhada em tempo real (Canvas 2D) em toda a largura do banner. Sem vídeo, sem GIF, sem React, sem Node.

## Arquivos
| Arquivo | Para quê |
|---|---|
| `omilia-hero.html` | Marcação do banner (HTML real, indexável) |
| `omilia-hero.css` | Estilos isolados: todas as classes começam com `.omh` |
| `omilia-hero.js` | Animação e interações (módulo autoexecutável, sem dependências) |
| `assets/soundwave.svg` | Soundwave oficial: referência visual e fallback estático |
| `elementor-widget.html` | Tudo num bloco só, pronto para colar no widget HTML |
| `preview.html` | Prévia local: abra com dois cliques |

## Instalar no Elementor
**Opção rápida (um widget):**
1. Envie `assets/soundwave.svg` em *Mídia → Adicionar nova* e copie a URL.
2. Abra `elementor-widget.html` e troque `URL-DA-SOUNDWAVE` por essa URL.
3. No Elementor, crie uma seção de **largura total**, sem padding e sem gap. Arraste um widget **HTML** e cole o conteúdo.

**Opção recomendada (arquivos separados, melhor cache):**
1. Envie `omilia-hero.css`, `omilia-hero.js` e `assets/soundwave.svg` para o tema filho
   (ex.: `/wp-content/themes/SEU-TEMA-FILHO/omilia-hero/`) ou por FTP.
2. Carregue-os no tema filho (`functions.php`):
   ```php
   add_action('wp_enqueue_scripts', function () {
     $u = get_stylesheet_directory_uri() . '/omilia-hero/';
     wp_enqueue_style('omilia-hero', $u . 'omilia-hero.css', [], '1.1');
     wp_enqueue_script('omilia-hero', $u . 'omilia-hero.js', [], '1.1', true);
   });
   ```
3. Cole o conteúdo de `omilia-hero.html` num widget HTML e ajuste o caminho de `soundwave.svg`.

A fonte é Roboto 400/700 (Google Fonts). Se o tema já carrega Roboto, não precisa repetir o link.
Se o cabeçalho do site tiver outra altura, defina `--hdr` (ex.: `.omh{--hdr:80px}`).

## Configuração central
No topo de `omilia-hero.js`, em `DEFAULTS`:
- `cycle`: duração do ciclo (padrão 15 s)
- `speed`: velocidade (1 = normal)
- `amplitude`: amplitude da onda
- `intensity`: brilho das linhas
- `lines` / `particles`: quantidade por dispositivo
- `dprMax`: limite de resolução interna do canvas
- `glass`: quantidade de Os por dispositivo · `glassSize`: altura mínima e máxima · `glassSpeed`: deriva quando parado · `glassScroll`: força dos efeitos ao rolar

Também dá para ajustar sem editar o arquivo:
```html
<section class="omh" data-omh data-omh-speed="0.8" data-omh-amplitude="1.1"> … </section>
```
ou, antes do script: `<script>window.OMH_CONFIG = { cycle: 18, intensity: 0.9 };</script>`

## O que acontece
- **Abertura:** a onda nasce como uma linha reta, que se estende a partir do centro e ganha amplitude.
- **Ciclo de 15 s, sem corte:** 0–3 s Escutar · 3–6 s Compreender · 6–9 s Resolver (Voice Agents, Chat Agents, Authentication Agents, CSR CoPilot) · 9–12 s Aprender · 12–15 s Inteligência contínua.
- **Onda reta em toda a largura**, centralizada, mais suave atrás dos textos para mantê-los legíveis.
- **Título:** ao rolar a página, as letras ondulam como uma onda sonora e voltam ao lugar quando a rolagem para.
- **Mouse:** a onda cresce perto do cursor e as camadas fazem parallax. **Scroll:** a amplitude diminui ao descer.
- **Os de vidro líquido:** Os grandes do logo Omilia, em vidro com refração. Com a página parada eles só flutuam; ao rolar, ganham impulso, giram, esticam, balançam, se deslocam em profundidades diferentes (parallax) e mandam pulsos pela onda.
  Eles fogem do cursor, batem uns nos outros, balançam como gelatina, podem ser **arrastados e arremessados**,
  e um clique num O manda um pulso pela onda. A onda também cresce onde um O passa por cima dela.
  A refração completa aparece no Chrome e no Edge; Safari e Firefox mostram o vidro desfocado, sem distorção.

## Acessibilidade e desempenho
- Textos e botões são HTML real (SEO e leitores de tela). O título mantém o texto completo em `aria-label`.
- Botão de pausa. Com `prefers-reduced-motion`, mostra uma versão estática e o título não ondula.
- A animação para quando o banner sai da tela ou a aba fica oculta.
- Canvas com resolução limitada em telas de alta densidade; menos linhas e partículas no celular.
- Sem áudio, sem microfone.
