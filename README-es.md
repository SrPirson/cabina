<p align="center">
  <img src="docs/images/hero-es.png" alt="Cabina, un panel lateral para Claude Code con la ventana de contexto, los límites de 5 horas y 7 días, el coste, los agentes y la tendencia" width="100%">
</p>

<h1 align="center">Cabina: el consumo de Claude Code, siempre a la vista</h1>

<p align="center">
  Un mod de Claude Code que deja tu <strong>contexto, límites de 5 horas y 7 días, coste, subagentes, archivos y git</strong><br>
  en un panel junto al chat, y te avisa antes de quedarte sin límite.
</p>

<p align="center">
  <a href="https://github.com/SrPirson/cabina/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FSrPirson%2Fcabina%2Fmain%2F.claude-plugin%2Fplugin.json&query=%24.version&label=versi%C3%B3n&color=d97757&style=flat-square" alt="Última versión"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-2.1.333%2B-d97757?style=flat-square" alt="Claude Code 2.1.333 o posterior">
  <img src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux%20%C2%B7%20WSL-555?style=flat-square" alt="Windows, macOS, Linux y WSL">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-3fb950?style=flat-square" alt="Licencia MIT"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

<p align="center">
  <a href="#instalación"><strong>Instalación</strong></a> ·
  <a href="#qué-enseña-el-panel">Qué enseña</a> ·
  <a href="#temas">Temas</a> ·
  <a href="#comandos">Comandos</a> ·
  <a href="#ajustes">Ajustes</a> ·
  <a href="#privacidad">Privacidad</a> ·
  <a href="#preguntas-frecuentes">Preguntas</a> ·
  <a href="CHANGELOG.md">Cambios</a>
</p>

<p align="center">
  <img src="docs/images/demo-es.gif" alt="Cabina durante una sesión de Claude Code: trabajan dos subagentes, se editan archivos, falla un test y se arregla, y el límite de 5 horas avisa de un ritmo alto" width="100%">
</p>

<p align="center"><sub>Una sesión inventada, dibujada por el propio código de Cabina.</sub></p>

## Instalación

Necesita Claude Code **2.1.333** o posterior. En una terminal:

```bash
claude plugin marketplace add SrPirson/cabina && claude plugin install cabina@cabina
```

Abre Claude Code y el panel sale solo (con menos de 144 columnas, tras tu primer prompt). Si ya tenías una sesión abierta, escribe en ella `/reload-plugins` y después `/cabina`.

> El panel se coloca a la derecha en pantalla completa (`/tui fullscreen`) y desde 110 columnas. En los demás casos pasa a ser un resumen de 8 filas junto al prompt.

<details>
<summary><strong>Instalar desde Claude Code, probarlo desde una copia, actualizar o desinstalar</strong></summary>

Dentro de Claude Code, una línea cada vez:

```
/plugin marketplace add SrPirson/cabina
```

```
/plugin install cabina@cabina
```

Para una sola sesión, desde una copia del repositorio:

```bash
git clone https://github.com/SrPirson/cabina
claude --plugin-dir ./cabina
```

Actualizar (o pulsa `↑ v…` en el panel cuando haya versión nueva):

```bash
claude plugin marketplace update cabina && claude plugin update cabina@cabina
```

Desinstalar:

```bash
claude plugin uninstall cabina@cabina
```

</details>

## Qué enseña el panel

<p align="center">
  <img src="docs/images/pane-guide-es.png" alt="El panel de Cabina comentado: cabecera, consumo, coste, actividad, agentes, tendencia, archivos, registro y proyecto" width="100%">
</p>

Cada apartado se puede ocultar. Si el panel es bajo, los opcionales se apartan en vez de cortarse.

### Saber que te acercas al límite

| Marca | Qué significa |
| --- | --- |
| `◆` | Dónde iría la barra a un ritmo constante. Si la pasas, vas por delante de ese ritmo |
| `▲ Ritmo alto · agotado en 1h 25m` | A este ritmo, el límite se acaba antes de reiniciarse |
| `▲ Crítico` | A este ritmo queda menos de una décima de la ventana. Envía una notificación por ventana, igual que al pasar del 90 % |
| `┃` y `⟲38k` | Dónde salta el autocompactado y los tokens que quedan hasta él |

Las barras van de verde a ámbar y a rojo según se llenan. Al pasar del 70 % de contexto aparece un botón para **compactar**, que pide una segunda pulsación. Los límites se sincronizan entre tus sesiones abiertas.

### Oír que Claude ha terminado

Suena una campanilla cuando Claude lo ha terminado **todo**, agentes en segundo plano incluidos. Puede sonar otra distinta cuando se para a pedirte un permiso o una respuesta. Hay doce sonidos, volumen ajustable y la opción de sonar solo con la terminal en segundo plano.

### Ocupar menos, o nada

<p align="center">
  <img src="docs/images/compact-es.png" alt="La vista reducida de Cabina encima del prompt y su línea de estado bajo el prompt con el panel cerrado" width="100%">
</p>

<details>
<summary><strong>Cada apartado en detalle</strong></summary>

- **Cabecera**: modelo, esfuerzo, modo de permisos (`plan`, `acceptEdits`…) y la herramienta en marcha, con cronómetro.
- **Consumo**: ventana de contexto y límites de 5 horas y 7 días, cada uno con la cuenta atrás hasta su reinicio.
- **Coste**: total de la sesión, gasto por hora, hoy y los últimos 7 días sumando todas las sesiones (frente a un presupuesto diario si lo pones), lo que costó, duró y a qué velocidad (tok/s) fue el último turno, tokens con el acierto de caché y tokens por modelo. Con varias cuentas, «Cuenta» separa lo gastado con la actual de lo de «Todas».
- **Actividad**: duración de la sesión, prompts enviados, herramientas más usadas con sus fallos (`Bash 12 ✗2`) y subagentes en curso.
- **Agentes**: cada subagente con sus tokens y su tiempo: `●` en marcha, `✓` terminado, `✗` fallido o parado. Si hay más de 6, la rueda del ratón recorre la lista. Las otras IAs lanzadas por Bash (`agy`, `gemini`, `codex`), por Claude o por ti con `!`, también salen, con `◆`.
- **Hooks**: los de tu `settings.json`, encendidos mientras corren, y cuál ha bloqueado.
- **Tendencia**: minigráficas del contexto y del coste por turno.
- **Archivos**: los editados en la sesión, del más reciente al más antiguo, con las líneas que ha escrito Claude (`+120 −34`). Los de fuera del proyecto salen atenuados.
- **Registro**: últimas ediciones, fallos, denegaciones, agentes, compactaciones y bloqueos de hooks.
- **Proyecto**: carpeta, rama de git, cambios sin commitear y la cuenta en uso con su plan. Al cambiar de cuenta, un aviso te lo dice.

`/clear` reinicia el panel con la sesión nueva.

</details>

## Temas

<p align="center">
  <img src="docs/images/themes.gif" alt="Los 11 temas de Cabina, cada uno sobre fondo oscuro y sobre fondo claro" width="100%">
</p>

11 temas, cada uno con paleta para fondo oscuro **y** para fondo claro: `classic`, `catppuccin`, `dracula`, `nord`, `tokyo-night`, `gruvbox`, `github`, `solarized`, `colorblind` (Okabe‑Ito, válida con protanopía, deuteranopía y tritanopía), `contrast` y `mono`.

Puedes dejar el fondo de tu terminal o pintar el panel en oscuro o en claro. Las barras y los acentos llegan al menos a 3:1 de contraste, el texto secundario a 4,5:1 y el normal a 7:1, y un test comprueba todos los colores.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `/cabina` | Abre el panel |
| `/cabina cerrar` | Cierra el panel |
| `/cabina config` | Abre los ajustes |
| `/cabina tema <nombre>` | Cambia de tema al momento, p. ej. `/cabina tema dracula` |
| `/cabina idioma <nombre>` | Elige el idioma: un código (`es`, `fr`) o cualquier nombre (`swahili`, `català`) |
| `/cabina fondo <terminal\|oscuro\|claro>` | Deja el fondo de la terminal o pinta el panel |
| `/cabina ayuda` | Lista los comandos |

En el panel, `Tab` pasa de un control a otro, `Enter` lo pulsa y `Esc` vuelve al prompt. Los subcomandos también valen en inglés.

## Ajustes

Pulsa **⚙ Ajustes** al pie del panel o escribe `/cabina config`. Los cambios se aplican al momento.

<details>
<summary><strong>Todos los ajustes y su valor por defecto</strong></summary>

| Ajuste | Valores | Por defecto |
| --- | --- | --- |
| Vista | `panel` (panel derecho), `compact` (un resumen encima del prompt, a cualquier anchura) | `panel` |
| Idioma | `auto`, `es`, `en`, `pt`, `fr`, `de`, `it`, `custom` | `auto` |
| Otro idioma | cualquier nombre o código de idioma, con `custom` | — |
| Tema | ver [Temas](#temas) | `classic` |
| Fondo | `auto` (terminal), `dark`, `light` | `auto` |
| Apartados | Consumo, Coste, Actividad, Agentes, Hooks, Tendencia, Archivos, Registro, Proyecto: cada uno sí/no | todos |
| Cuenta en uso | muestra bajo Proyecto el correo de la cuenta, leído de `~/.claude.json` | sí |
| Hooks en vivo | enciende los hooks de `settings.json` mientras corren; se apaga solo si un plugin de la organización se salta los eventos de Cabina | sí |
| Línea de estado | con el panel cerrado, contexto, límites y coste bajo el prompt | sí |
| Sonido al terminar | `off`, `chime`, `bell`, `doorbell`, `ping`, `sonar`, `gong`, `marimba`, `harp`, `drop`, `knock`, `retro`, `fanfare` | `chime` |
| Sonido si te necesita | los mismos | `off` |
| Volumen de las alertas | `10`, `20`, `40`, `60`, `80`, `100` (%), sobre el volumen del sistema | `40` |
| Sonar solo en segundo plano | en silencio mientras la ventana de la terminal tiene el foco | no |
| Presupuesto diario | dólares al día entre todas las sesiones, p. ej. `10`; dibuja Hoy como una barra | — |

Las mismas opciones están en `/config` o en `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "cabina@cabina": {
      "options": {
        "theme": "tokyo-night",
        "background": "dark",
        "show_trend": false
      }
    }
  }
}
```

</details>

## Privacidad

Cabina lee lo que Claude Code ya sabe de la sesión y no lo envía a ningún sitio. No tiene telemetría. Esto es todo lo que toca fuera del panel:

| Qué | Cuándo |
| --- | --- |
| Descarga su propio `plugin.json` de GitHub | Al empezar la sesión, para avisarte de versiones nuevas |
| Ejecuta `git status` y `git diff --shortstat` | En la carpeta de la sesión, para el apartado Proyecto |
| Lee el correo y el plan de la cuenta en `~/.claude.json` | Al empezar y en cada prompt; se queda en pantalla y en el almacén local de plugins de Claude Code |
| Pide una traducción a Claude Haiku | Solo para un idioma que no venga incluido, una vez |
| Ejecuta un reproductor de sonido | Para las alertas: PowerShell, `afplay` o el primero que haya de `pw-play`, `paplay`, `aplay` y `ffplay` |
| Ejecuta `claude plugin update` | Solo si pulsas el botón de actualizar |

## Preguntas frecuentes

**¿Cómo veo siempre mis límites de uso de Claude Code?**
Instala Cabina. El apartado Consumo enseña los límites de 5 horas y 7 días con lo que falta para que se reinicien, y con el panel cerrado siguen en la línea de estado.

**¿Gasta tokens?**
No. El panel se dibuja en tu equipo. La única excepción es la llamada a Haiku que traduce los textos a un idioma que no venga incluido.

**¿Por qué sale junto al prompt y no a la derecha?**
Claude Code solo coloca paneles a la derecha en pantalla completa y desde 110 columnas. Escribe `/tui fullscreen` y ensancha la ventana. En Windows por SSH no hay pantalla completa: usa la vista `compact`.

**¿En qué idiomas está?**
Trae English, Español, Português, Français, Deutsch e Italiano, y `auto` sigue el ajuste `language` de Claude Code. También vale cualquier otro: `/cabina idioma swahili`.

**No oigo las alertas.**
Suenan en la máquina donde corre Claude Code; por SSH recibes la notificación de la terminal. Con `claude -p` no suenan.

**Pone «datos parciales: un plugin salta los hooks».**
Un plugin gestionado por tu organización atiende esos eventos antes que Cabina. Pueden faltar el modo de permisos, Hooks y parte del Registro; lo demás funciona.

## Más

¿Has encontrado un fallo o echas algo en falta? [Abre una incidencia](https://github.com/SrPirson/cabina/issues). Si Cabina te sirve, una ⭐ ayuda a que otros la encuentren.

Del mismo autor: [webeyes](https://github.com/SrPirson/webeyes), para que Claude Code vea vídeos.

[MIT](LICENSE) © [SrPirson](https://github.com/SrPirson)
