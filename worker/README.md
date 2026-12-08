# eBay Pricing Worker

Cloudflare Worker for the [Ate Bit Tech Price Guide](https://www.atebit.tech/store/). It returns active fixed-price eBay Browse listings from the first page, preserves eBay Partner Network tracking, and classifies vintage items using eBay categories and listing titles. Pass `mode=auction` to browse active auctions. Sold-price comparisons are currently unavailable.

## Deploy

Update the existing `ebay-pricing` Worker. Set `EBAY_APP_ID` and `EBAY_CERT_ID` as Cloudflare Worker secrets through the authenticated dashboard or Wrangler secret commands. Enter the values through the secure prompts.

Upload the candidate with `npx wrangler versions upload` from this directory. Verify an active-listings search on the preview and then deploy that version. Keep the custom domain `pricing.atebit.tech` and the existing workers.dev route enabled.

## API

```text
GET https://pricing.atebit.tech/?q=Commodore+64&marketplace=EBAY_US
GET https://pricing.atebit.tech/?q=Commodore+64&category=162075&marketplace=EBAY_GB
```

Auction responses include the current bid, or the starting bid where available, as `price`, plus `bidCount` and `endsAt`. A successful response includes `results`, `marketplace`, `currency`, `sampleLimited`, and `priceGuideAvailable: false`. Listings include a `listingKind` for grouping asking prices. An empty search returns HTTP 200 with an empty `results` array. An eBay upstream error returns HTTP 502 with `code: "EBAY_UNAVAILABLE"`.
