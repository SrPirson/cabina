<p align="center"><img src=".claude-plugin/icon.png" alt="Cabina" width="128"></p>

<h1 align="center">Cabina</h1>

<p align="center"><strong>Un panel lateral limpio para Claude Code: todo lo que hace tu sesión, de un vistazo.</strong></p>

<p align="center">
  <a href="https://github.com/SrPirson/cabina/releases"><img src="https://img.shields.io/badge/versi%C3%B3n-1.5.8-d97757?style=for-the-badge" alt="Versión 1.5.8"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-2.1.333%2B-d97757?style=for-the-badge" alt="Claude Code 2.1.333 o posterior">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-3fb950?style=for-the-badge" alt="Licencia MIT"></a>
</p>

<p align="center">
  🇬🇧 <a href="README.md">English</a>
</p>

<p align="center">
  <a href="#instalación"><strong>Instalación</strong></a> ·
  <a href="#comandos">Comandos</a> ·
  <a href="#ajustes">Ajustes</a> ·
  <a href="#temas">Temas</a> ·
  <a href="#idiomas">Idiomas</a>
</p>

---

## 📸 Capturas

<p align="center">
  <img src="docs/images/panel-es.png" alt="El panel Cabina: consumo, coste, actividad, archivos y proyecto" width="380">
</p>

<table align="center">
  <tr>
    <td align="center"><img src="docs/images/ajustes-idioma.png" alt="Ajuste de idioma" width="200"><br><sub>Idioma</sub></td>
    <td align="center"><img src="docs/images/ajustes-tema.png" alt="Ajuste de tema" width="200"><br><sub>Tema</sub></td>
    <td align="center"><img src="docs/images/ajustes-fondo.png" alt="Ajuste de fondo" width="200"><br><sub>Fondo</sub></td>
    <td align="center"><img src="docs/images/ajustes-apartados.png" alt="Ajuste de apartados" width="200"><br><sub>Apartados</sub></td>
  </tr>
</table>

## Qué hace

Cabina coloca junto a la conversación un panel con los datos que normalmente tienes que ir a buscar: cuánto contexto queda, cuánto te falta para los límites de 5 horas y de 7 días y cuándo se reinician, cuánto lleva costada la sesión y a qué ritmo gasta, qué está haciendo Claude ahora mismo y qué archivos ha tocado. Se actualiza solo y no estorba. Lo que no necesites se puede ocultar.

## Funciones

- **Consumo**: ventana de contexto y límites de 5 horas y 7 días con cuenta atrás hasta el reinicio, en verde → ámbar → rojo según se llenan. Un `◆` en cada límite marca dónde irías a ritmo uniforme, y `▲ Ritmo alto · agotado en 1h25m` avisa cuando al ritmo actual se acaba antes del reinicio (`▲ Crítico`, en rojo, cuando falta menos de una décima de la ventana). Un límite crítico, o pasado del 90 %, además envía una notificación por ventana, y la vista compacta y la línea de estado muestran un `▲` a su lado. La barra de contexto marca dónde salta el autocompactado (`410k ⟲38k`: tokens usados y los que quedan hasta él). Al pasar del 70 % aparece un botón para **compactar**, que pide una segunda pulsación.
- **Coste**: total de la sesión, gasto por hora, hoy y los últimos 7 días sumando todas las sesiones (frente a un presupuesto diario si lo pones), lo que costó, duró y a qué velocidad (tok/s) fue el último turno, tokens con el acierto de caché y tokens por modelo cuando hay varios. Si usas varias cuentas, «Cuenta» separa lo gastado con la actual de lo de «Todas».
- **Actividad**: duración de la sesión, prompts enviados, herramientas más usadas con sus fallos (`Bash 12 ✗2`) y subagentes en curso.
- **Agentes**: cada subagente con sus tokens y su tiempo, `●` mientras trabaja, `✓` al terminar y `✗` en rojo si falla o se para. Los cronómetros avanzan solos sin redibujar el panel. Si hay más de 6, un `↕` en la cabecera y la rueda del ratón recorre la lista. Las otras IAs lanzadas por Bash (`agy`, `gemini`, `codex`), por Claude o por ti con `!`, también salen aquí, con `◆` y su tiempo.
- **Tendencia**: minigráficas del contexto y del coste por turno.
- **Archivos**: los archivos editados en la sesión, del más reciente al más antiguo, con las líneas que ha escrito Claude (`+120 −34`). Los de fuera del proyecto salen atenuados.
- **Registro**: lo último que ha pasado: ediciones, fallos, denegaciones, agentes, compactaciones y bloqueos de hooks.
- **Proyecto**: carpeta, rama de git, cambios sin commitear (`+120 −34 · 5 sin commitear`) y la cuenta en uso con su plan (`@ ana@empresa.com · Team · Empresa`). Al cambiar de cuenta, un aviso te lo dice.
- **Estado en directo**: modelo, esfuerzo, modo de permisos (`plan`, `acceptEdits`…) y la herramienta que se está usando, con cronómetro.
- **Línea de estado**: con el panel cerrado, `ctx 42% · 5h 60% · $3.20` sigue bajo el prompt.
- **Alertas sonoras**: una campanilla cuando Claude lo ha terminado todo, agentes en segundo plano incluidos, y si quieres otra distinta cuando se para a pedirte un permiso o una respuesta. Doce sonidos, volumen ajustable y la opción de sonar solo con la terminal en segundo plano. Funciona en Windows, macOS, Linux y WSL.
- **Resumen encima del prompt**: fuera de pantalla completa el panel pasa a un resumen de 8 filas.
- **`/clear`** reinicia el panel con la sesión nueva.
- **11 temas**, cada uno con paleta para fondo oscuro **y** para fondo claro, con el contraste WCAG comprobado en todos los colores.
- **Fondo**: el de la terminal, o el panel pintado en oscuro o en claro, con el texto a juego.
- **Cualquier idioma**: 6 incluidos y cualquier otro traducido una sola vez y guardado.
- **Solo lo que quieras ver**: cada apartado se puede mostrar u ocultar.
- **Se adapta al alto**: si el panel es bajo, los apartados opcionales se apartan en vez de cortarse.

## Instalación

Necesita Claude Code **2.1.333** o posterior. Dentro de Claude Code:

```
/plugin marketplace add SrPirson/cabina
/plugin install cabina@cabina
/reload-plugins
/cabina
```

Desde una terminal:

```bash
claude plugin marketplace add SrPirson/cabina
claude plugin install cabina@cabina
```

Para una sola sesión, desde una copia del repositorio:

```bash
git clone https://github.com/SrPirson/cabina
claude --plugin-dir ./cabina
```

**Actualizar**

```bash
claude plugin marketplace update cabina && claude plugin update cabina@cabina
```

**Desinstalar**

```bash
claude plugin uninstall cabina@cabina
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `/cabina` | Abre el panel |
| `/cabina cerrar` | Cierra el panel (`/cabina` lo vuelve a abrir) |
| `/cabina config` | Abre la vista de ajustes |
| `/cabina tema <nombre>` | Cambia de tema al momento, p. ej. `/cabina tema dracula` |
| `/cabina idioma <nombre>` | Elige el idioma: un código (`es`, `fr`) o cualquier nombre (`swahili`, `català`) |
| `/cabina fondo <terminal\|oscuro\|claro>` | Deja el fondo de la terminal o pinta el panel |
| `/cabina ayuda` | Lista los comandos |

Los subcomandos también valen en inglés: `theme`, `language`, `background`, `settings`…

### Teclado

| Tecla | Qué hace |
| --- | --- |
| `Tab` | Pasa de un control del panel a otro (⚙ Ajustes, compactar) |
| `Enter` | Pulsa el control seleccionado |
| `↑` `↓` | En ajustes, recorre una lista |
| `Enter` | En ajustes, guarda la opción marcada o muestra/oculta un apartado |
| `Esc` | Devuelve el teclado al prompt |

## Ajustes

Abre **⚙ Ajustes** al pie del panel o escribe `/cabina config`. Cada cambio se aplica al momento. Todo lo de esta tabla se cambia ahí: Cuenta en uso, Línea de estado, Hooks en vivo y Sonar solo en segundo plano en **Opciones**, y el presupuesto escribiéndolo en **Presupuesto diario**.

| Ajuste | Valores | Por defecto |
| --- | --- | --- |
| Vista | `panel` (panel derecho), `compact` (un resumen encima del prompt, a cualquier anchura; `/cabina` sigue abriendo el panel) | `panel` |
| Idioma | `auto`, `es`, `en`, `pt`, `fr`, `de`, `it`, `custom` | `auto` |
| Otro idioma | cualquier nombre o código de idioma, con `custom` | — |
| Tema | ver [Temas](#temas) | `classic` |
| Fondo | `auto` (terminal), `dark`, `light` | `auto` |
| Apartados | Consumo, Coste, Actividad, Agentes, Hooks, Tendencia, Archivos, Registro, Proyecto: cada uno sí/no | todos |
| Cuenta en uso | muestra el correo de la cuenta con la que has iniciado sesión bajo Proyecto, leído de `~/.claude.json`; para cuando un plugin de seguridad se lo oculta a Cabina | sí |
| Hooks en vivo | enciende los hooks de `settings.json` al ejecutarse; se apaga solo si un plugin de la organización se salta los eventos de Cabina, y quedan solo los bloqueos y el contexto añadido | sí |
| Línea de estado | con el panel cerrado, contexto, límites y coste bajo el prompt | sí |
| Sonido al terminar | `off`, `chime` (campanilla), `bell` (campana), `doorbell` (timbre), `ping`, `sonar`, `gong`, `marimba`, `harp` (arpa), `drop` (gota de agua), `knock` (toc, toc), `retro`, `fanfare` (fanfarria); al elegirlo se oye | `chime` |
| Sonido si te necesita | los mismos; cuando Claude espera un permiso o una respuesta | `off` |
| Volumen de las alertas | `10`, `20`, `40`, `60`, `80`, `100` (%), sobre el volumen del sistema; al elegirlo se oye | `40` |
| Sonar solo en segundo plano | en silencio mientras la ventana de la terminal tiene el foco; si la terminal no informa del foco, suena siempre | no |
| Presupuesto diario | dólares al día sumando sesiones, p. ej. `10`; dibuja Hoy como barra | — |

Las mismas opciones están en `/config`, o en `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "cabina@cabina": {
      "options": {
        "language": "es",
        "theme": "tokyo-night",
        "background": "dark",
        "show_trend": false
      }
    }
  }
}
```

## Temas

| Tema | |
| --- | --- |
| `classic` | Los colores de Claude Code; sigue el tema de tu terminal |
| `catppuccin` | Mocha en oscuro, Latte en claro |
| `dracula` | Dracula, con una variante clara al estilo Alucard |
| `nord` | Polar Night en oscuro, Snow Storm en claro |
| `tokyo-night` | Night en oscuro, Day en claro |
| `gruvbox` | Gruvbox oscuro y claro |
| `github` | GitHub oscuro y claro |
| `solarized` | Solarized oscuro y claro |
| `colorblind` | Paleta Okabe‑Ito, apta para protanopía, deuteranopía y tritanopía |
| `contrast` | Alto contraste |
| `mono` | Monocromo |

Cada tema tiene una paleta para fondo oscuro y otra para fondo claro. Con el fondo `auto`, Cabina elige la que corresponde a tu tema de Claude Code. Barras y acentos llegan como mínimo a un contraste de **3:1** sobre su fondo, el texto secundario a **4,5:1** y el texto principal a **7:1**, y un test los comprueba todos.

## Idiomas

English, Español, Português, Français, Deutsch e Italiano vienen incluidos. Para cualquier otro, elige **Otro idioma** (o `/cabina idioma swahili`): Cabina pide a Claude Haiku una sola vez que traduzca sus etiquetas, comprueba la respuesta y la guarda para las siguientes sesiones. Si la traducción falla, usa el inglés.

`auto` sigue el ajuste `language` de Claude Code.

## Notas

- Las alertas suenan en el equipo donde corre Claude Code: con PowerShell en Windows y WSL, `afplay` en macOS, y en Linux con el primero que haya de `pw-play`, `paplay`, `aplay` o `ffplay`. Si no hay ninguno, por ejemplo por SSH, se envía la notificación de la terminal (`preferredNotifChannel`). Con `claude -p` no suenan.
- Cabina lee lo que Claude Code ya sabe de la sesión. No hace peticiones de red propias; la única llamada a un modelo es la traducción, una sola vez, de un idioma no incluido.
- Los datos de git salen de ejecutar `git status` y `git diff --shortstat` en local, en la carpeta de la sesión.
- Los ajustes se guardan en `~/.claude/settings.json`, en `pluginConfigs["cabina@cabina"]`.

---

**Autor:** [SrPirson](https://github.com/SrPirson) · Licencia MIT
