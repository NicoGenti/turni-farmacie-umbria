# Design system — Farmacie di turno in Umbria

Questa è la sorgente di verità per le decisioni visive e i token dell'app. I valori sono
implementati come custom property in `src/index.css` ed esposti a Tailwind da
`tailwind.config.js`; i componenti usano i token semantici, non classi raw decise
caso per caso.

## Direzione e motivazioni

**Servizio civico sanitario → stile «civic minimal» ad alta leggibilità → tipografia
umanistica grande → verde farmacia formalizzato in token → prima la risposta, poi la ricerca.**

L'utente tipo consulta il servizio su mobile, spesso in urgenza e in condizioni di salute
non ottimali. L'interfaccia deve quindi essere istituzionale e immediata: gerarchia chiara,
testo leggibile, azioni riconoscibili, nessuna decorazione che competta con la risposta.

- **Variance 3**: layout centrato e prevedibile.
- **Motion 2**: solo feedback essenziali; rispetto di `prefers-reduced-motion`.
- **Density 3**: spazi generosi e densità ridotta, soprattutto su mobile.
- **Breakpoint principale**: 640 px; il layout è mobile-first.

## Palette `brand` esistente

La palette verde esistente è mantenuta come palette primitiva. I componenti non usano le
singole scale `brand-50`…`brand-900`, ma i token semantici `action` derivati da questi valori.

| Primitivo | Valore |
|---|---|
| `brand-50` | `#eef7f2` |
| `brand-100` | `#d7ecdf` |
| `brand-200` | `#b0d9c3` |
| `brand-300` | `#7fbea0` |
| `brand-400` | `#4d9d7b` |
| `brand-500` | `#2c8060` |
| `brand-600` | `#1d674c` |
| `brand-700` | `#18523e` |
| `brand-800` | `#144233` |
| `brand-900` | `#0f362b` |

## Token colore semantici

| Token CSS / utility Tailwind | Valore | Uso |
|---|---|---|
| `--color-canvas` / `bg-canvas` | `#f7f8f6` | Sfondo della pagina |
| `--color-surface` / `bg-surface` | `#ffffff` | Card, pannelli, header dei contenuti |
| `--color-surface-subtle` / `bg-surface-subtle` | `#f9fafb` | Hover neutro e superfici secondarie |
| `--color-surface-muted` / `bg-surface-muted` | `#f3f4f6` | Skeleton e riempimenti neutri |
| `--color-surface-strong` / `bg-surface-strong` | `#e5e7eb` | Badge neutri |
| `--color-content` / `text-content` | `#1c2b27` | Testo primario |
| `--color-content-subtle` / `text-content-subtle` | `#374151` | Testo secondario e placeholder |
| `--color-content-muted` / `text-content-muted` | `#4b5563` | Metadati e note |
| `--color-content-inverse` / `text-content-inverse` | `#ffffff` | Testo su azione o header verde |
| `--color-line` / `border-line`, `ring-line` | `#e5e7eb` | Bordi e separatori |
| `--color-line-strong` / `border-line-strong` | `#d1d5db` | Bordi dei controlli |
| `--color-action` / `bg-action`, `border-action` | `#18523e` | Azione primaria e selezione |
| `--color-action-strong` / `bg-action-strong`, `text-action-strong` | `#144233` | Header, hover e link primari |
| `--color-action-emphasis` / `text-action-emphasis` | `#0f362b` | Titoli e badge su verde chiaro |
| `--color-action-accent` / `bg-action-accent`, `ring-action-accent` | `#1d674c` | Indicatori e focus |
| `--color-action-soft` / `text-action-soft` | `#b0d9c3` | Testo secondario sull'header |
| `--color-action-subtle` / `bg-action-subtle` | `#eef7f2` | Sfondo selezionato o hover verde |
| `--color-action-muted` / `bg-action-muted` | `#d7ecdf` | Badge informativi verdi |
| `--color-warning` / `border-warning` | `#fcd34d` | Bordo di avvisi e stati senza dati |
| `--color-warning-subtle` / `bg-warning-subtle` | `#fffbeb` | Sfondo di avviso |
| `--color-warning-muted` / `bg-warning-muted` | `#fef3c7` | Badge «in appoggio» |
| `--color-warning-content` / `text-warning-content` | `#78350f` | Testo sugli sfondi di avviso |
| `--color-danger-content` / `text-danger-content` | `#991b1b` | Errori di validazione puntuali |

Il contrasto è parte del token: non accoppiare liberamente foreground e background. Le
combinazioni già usate dai componenti sono quelle consentite; ogni modifica va verificata
con il controllo di contrasto dello smoke test.

## Tipografia

Font: **Source Sans 3**, self-hosted in `src/assets/fonts/`, pesi variabili 400–700.
Nessuna richiesta a font provider esterni. Il font di fallback è di sistema.

| Token | Mobile | Desktop ≥ 640 px | Utility | Uso |
|---|---:|---:|---|---|
| `--font-family-body` | Source Sans 3 | Source Sans 3 | `font-sans` | Font dell'app, fallback di sistema |
| `--font-size-caption` | 14 px | 14 px | `text-xs` | Legenda del calendario |
| `--font-size-small` | 15 px | 16 px | `text-sm` | Metadati, badge, azioni |
| `--font-size-body` | 17 px | 18 px | `text-base` e body | Testo corrente |
| `--font-size-title` | 20 px | 20 px | `text-lg`, `text-xl` | Titoli di sezione |
| `--font-size-heading` | 24 px | 24 px | `text-2xl` | Titolo dell'app |
| `--font-size-display` | 30 px | 30 px | `text-3xl` | Titolo desktop |

Line height: `--line-height-body: 1.5` per il testo corrente, `--line-height-snug: 1.375`
per titoli compatti, `--line-height-tight: 1.2` per il titolo principale. Lunghezza delle
righe target: 60–75 caratteri; i paragrafi usano `max-w-xl` quando necessario.

**Nota su `text-lg` e `text-xl`**: entrambe le utility mappano sullo stesso token
`--font-size-title` (20 px). Non esiste un gradino tipografico intermedio tra il testo
corrente (17–18 px) e i titoli di sezione (20 px): chi cerca «un passo più grande» di
`text-lg` deve usare `text-2xl` (24 px, titolo dell'app). L'aliasing è intenzionale e
mantiene la scala tipografica volutamente ridotta.

## Spazi, controlli e forme

La scala di base è 4 px. Le utility Tailwind standard `p-2`, `gap-2`, `mt-3` ecc. restano
ammesse solo per ritmi interni; layout e superfici riusano questi token semantici:

| Token | Valore | Utility / uso |
|---|---:|---|
| `--size-touch` | 44 px | `min-h-touch`, `min-w-touch`, `grid-cols-calendar`; target minimo |
| `--size-calendar-month` | 9 rem | `min-w-calendar-month`; etichetta del mese |
| `--space-gutter` | 16 px | `px-gutter`, `-mx-gutter`, `focus:left-gutter`, `focus:top-gutter`; margine laterale mobile |
| `--space-card-sm` | 16 px | `p-card-sm`; card compatte |
| `--space-card` | 20 px | `p-card`; pannello mobile |
| `--space-card-lg` | 24 px | `sm:p-card-lg`; pannello desktop |
| `--space-section` | 24 px | `py-section`; respirazione verticale |

Raggi: 8 px per i controlli (`rounded-lg`), 12–16 px per le card (`rounded-xl`/`rounded-2xl`),
`rounded-full` solo per badge e indicatori. Ombre leggere (`shadow-sm`) e anello `ring-line`;
niente gradienti, glassmorphism o ombre decorative.

## Pattern dei componenti

- **Card**: `bg-surface`, bordo o `ring-line`, padding `p-card-sm`/`p-card`.
- **Azione primaria**: `bg-action text-content-inverse`, hover `bg-action-strong`.
- **Azione secondaria**: `border-action text-action-strong`, hover `bg-action-subtle`.
- **Avviso**: `border-warning bg-warning-subtle text-warning-content`, sempre con testo
  esplicito e mai affidato al solo colore.
- **Calendario**: ogni giorno conserva la sua `aria-label`; al puntino si affianca il numero
  visibile dei turni. Il trattino `—` indica assenza di dati strutturati. Il giorno selezionato
  usa anche `aria-pressed`, non soltanto lo sfondo.
- **Icone**: solo SVG con `aria-hidden="true"` quando decorative; niente emoji come icone.
- **Manifest**: `public/manifest.webmanifest`, URL relativi al manifest, `theme_color: #144233`,
  `background_color: #f7f8f6`, icone PNG locali opache 192×192 e 512×512, `any maskable`.
  Il collegamento dalla pagina usa il percorso assoluto (`/manifest.webmanifest`), perché dal
  pre-rendering le pagine vivono a profondità diverse (`/turni/<zona>/`, issue #55).

## Anti-pattern

- Hex, `gray-*`, `brand-*`, `amber-*` o `red-*` direttamente nei componenti.
- Nuovi font size arbitrari, testo corrente sotto 17 px o testo funzionale sotto 14 px.
- Colore come unico vettore di stato, errori solo in alto, placeholder come unica label.
- Target touch sotto 44×44 px, affordance solo hover, focus outline rimosso senza sostituto.
- Animazioni decorative, animazione di width/height, movimento senza reduced-motion.
- Richieste runtime a terze parti, font remote, icone emoji, decorazioni che riducono la
  leggibilità della risposta.
- Dark mode ottenuta con filtri o inversione: se mai introdotta, richiederà token e contrasti
  ridefiniti esplicitamente.

## Verifica

Prima della consegna: `npm test`, `npm run test:py`, `npm run build`, `npm run test:smoke`.
Lo smoke test copre contrasto, target 44×44, overflow a 320 px, navigazione da tastiera,
deep link, stati asincroni, calendario e manifest. Completare anche la checklist UI/UX
pre-delivery; VoiceOver/TalkBack resta una verifica manuale da registrare separatamente.
