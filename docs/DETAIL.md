![CxTS Hub](preview.svg)

## What it does

- **Model sync**: Keeps CxTS chat models in sync with DeepSeek Harness. Names, context limits, and pricing follow the CxTS catalog.
- **Account and balances**: Sign in with your account name and API key. The composer shows your account, top-up balance, and gift balance (when above zero); click it for today’s usage and balance details.
- **Image generation**: Text-to-image and image-to-image: first pick the API Key to bill (enabled keys only; required; defaults to the first enabled key; remembers the last selection across tabs and reloads; a stale cached key stays unselected and never falls back silently; use “Add one →” if no key is available), then fill the same fields as the platform creation center (model, reference images, prompt, negative prompt, ratio, output format, random seed). Ratios, reference limits, and output formats follow the model capability; results keep their original aspect ratio and can be opened in a large preview; billing uses the selected API Key, with the same activity price and actual charge as the web page.
- **Video generation**: Text-to-video and image-to-video, also starting with the required API Key selector (shared with the Image tab and the same rule), with the same fields as the platform creation center (generation mode, model, reference images, prompt, duration, resolution, aspect ratio, random seed); the reference-image limit follows the selected model. Track progress while generating, then open or download the result; billing uses the selected API Key.
- **Usage and history**: View token usage and spend for today and the last 7 / 30 / 90 days, filter by any API Key through a searchable picker, switch the spend chart between call type and API Key dimensions, export CSV, and review the last 24 hours of generation history. Model cards follow the platform units: per-second video shows seconds, per-image models show images, and seedance video models show output tokens only. Empty data states simply show “No data”.
- **Controls and charts**: Every dropdown uses a themed React listbox (never the native browser popup); chart tooltips use the platform usage-page typography, API request charts use smooth curves, and peak/off-peak models show separate peak and off-peak prices on the Models tab.
- **Overview and usage**: The overview shows today’s usage, usage assets (top-up balance / total spend, plus gift balance when above zero), three feature switches, and a 7-day spend bar chart with hover details. The Usage page follows the platform usage layout with asset cards, period totals, a stacked daily spend chart by model, and per-model request / token trend cards.
- **Composer enhancements**: Show platform discounts beside models, and show the account/balance popover only while a CxTS model is selected.

## How to use

1. Open **CxTS Hub** in the left sidebar.
2. On first use, go to **Account** and sign in with your account name (username or e-mail) and API key. Sign-in data stays on this device.
3. In **Image** or **Video**, first choose the **API Key** at the top of the parameter sidebar (required; Image and Video share the last selection; when no usable key exists, click “Add one →” to create one on the website and the newest key is selected automatically after returning), then pick a model, set its parameters, and click Start generating. Unsubmitted drafts are saved automatically and cleared after a successful submit; there is no estimate-cost button or manual clear-draft action. Time-of-day models show their peak / off-peak prices in the model details.
4. Use **Models** to inspect capabilities, pricing, and availability. Drag the handle on the left of a model to reorder (or press ↑ / ↓ when focused).
5. Use **Models** for catalog sync, capabilities, pricing, and order; use **Appearance** for the sidebar entry, model discounts, and the composer account display.

> Amounts are shown as provided by the CxTS platform. Image and video generation is billed by model, usage, and the selected API Key (the key is required and the selected token is the billing subject).
