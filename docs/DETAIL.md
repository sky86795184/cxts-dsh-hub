![CxTS Hub](preview.svg)

# CxTS Hub

Connect DeepSeek Harness to CxTS platform capabilities:

- **Model sync**: sync platform chat models into DSH with names, capabilities and pricing from the platform catalog.
- **Account**: on `cxts.zdniu.com`, the plugin signs in by resolving the account that owns a local `CXTS_API_KEY`; otherwise use manual account-name + API-key sign-in. Failed automatic attempts stay retryable and keep the manual path. View account information, balance and spending after signing in.
- **Usage**: view token usage, spending statistics and details.
- **Image generation**: choose a model, fill in parameters and submit image generation tasks.
- **Video generation**: choose a model, fill in parameters and submit video generation tasks, then review results in history.
- **Appearance**: adjust sidebar entry and composer enhancements, with light/dark theme support.

## Install and start

1. Install `@cxts/dsh-hub` from the DSH plugin marketplace, public npm, or GitHub Releases.
2. Open **CxTS Hub** from the left sidebar.
3. On `cxts.zdniu.com` the plugin signs in automatically when a local `CXTS_API_KEY` exists; otherwise sign in on the Account tab. Then sync models on the Models tab.

## Notes

Generation tasks and usage data are provided by the CxTS platform. Pricing and billing follow the platform pages. Use of this plugin is subject to the platform terms of service and applicable laws.
