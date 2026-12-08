// Ate Bit Tech Price Guide. Browse returns active listings.
const EBAY_SCOPE = 'https://api.ebay.com/oauth/api_scope';
const TRACKING_PARAMS = {
  mkcid: '1', mkrid: '711-53200-19255-0', siteid: '0',
  toolid: '80006', mkevt: '1', campid: '5339157717'
};
const MARKETPLACES = {
  EBAY_US: { name: 'US', currency: 'USD', symbol: '$' },
  EBAY_CA: { name: 'Canada', currency: 'CAD', symbol: 'CA$' },
  EBAY_GB: { name: 'UK & Ireland', currency: 'GBP', symbol: '£' },
  EBAY_AU: { name: 'Australia & NZ', currency: 'AUD', symbol: 'AU$' }
};
const KNOWN_CATS = {
  '162075': 'Vintage Computers & Mainframes',
  '175690': 'Vintage Parts & Accessories',
  '14906': 'Vintage Manuals & Merchandise',
  '4193': 'Other Vintage Computing'
};
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const PAGE_SIZE = 200;
const FIXED_PRICE = 'FIXED_PRICE';
const AUCTION = 'AUCTION';
const systems = '162075';
const parts = '175690';
const manualsAndMerch = '14906';
const other = '4193';

function classifyItem(item) {
  const ebayCategory = item.categories?.find(category => Object.hasOwn(KNOWN_CATS, category.categoryId))?.categoryId;
  const title = (item.title || '').toLowerCase().replace(/[’']/g, '').replace(/[–—]/g, '-');
  const [lead, ...additions] = title.split(/\s+(?:w\/\s*|(?:with|w|without|incl\.?|include[sd]?|including|comes with)\s+)|\s+\+\s+/);
  // A plus can also join two subjects within the title of a manual.
  const subject = additions.length && /\b(?:service|troubleshooting)\s*$/.test(lead) ? title : lead;
  const documentation = /\b(?:manuals?|guides?|handbooks?|reference books?|books?|schematics?|instructions?|documentation|magazines?|newsletters?|catalog(?:ue)?s?|brochures?)\b/;
  const merchandise = /\b(?:t[ -]?shirts?|mugs?|stickers?|decals?|patches|patch|posters?|art prints?|keychains?|pennants?|pinbacks?|badges?|lanyards?|embroidered|baseball caps?|hats?)\b/;
  const accessory = /\b(?:adapters?|adaptors?|batter(?:y|ies)|bezels?|boards?|cables?|caps?|capacitors?|cases?|cartridges?|chassis|chips?|controllers?|converters?|covers?|datasette|datassette|disk drives?|drives?|dust covers?|expanders?|expansion|faceplates?|gotek|heatsinks?|interface|joysticks?|keyboards?|keycaps?|kits?|memory|modems?|vicmodem|modules?|monitors?|motherboards?|mouse|mice|pcb|power supplies|power supply|printers?|psu|ram|replacement|(?:original )?box only|empty box|shells?|switches?)\b/;
  const software = /\b(?:software|video games?|games?|dis[ck]ettes?|flopp(?:y|ies)|cassette|rom|operating system)\b/;
  const hardware = /\b(?:computer|microcomputer|mainframe|workstation|laptop|system unit|desktop pc)\b/;
  const partSubject = subject.replace(/\b(?:missing|broken|damaged)\s+(?:keys?|keycaps?|keyboard)\b/g, '');

  const hardwareWithExtras = hardware.test(subject) && /\b(?:serial|sn|model\/mpn|powers on|power supply|(?:original|orig) box)\b/.test(subject);
  const softwareLead = /\b(?:software lot|software bundle|compiler|toolkit|cartridge)\b/.exec(subject);
  const documentMatch = documentation.exec(subject);
  if (softwareLead && (!documentMatch || softwareLead.index < documentMatch.index)) {
    return { id: other, kind: 'other' };
  }
  if (documentMatch && !hardwareWithExtras) return { id: manualsAndMerch, kind: 'manuals' };
  if (/\b(?:emulator|raspberry pi|pi1541|gpio)\b.*\bhat\b/.test(subject)) return { id: parts, kind: 'parts' };
  if (merchandise.test(subject)) return { id: manualsAndMerch, kind: 'merch' };
  if (/\b(?:box only|empty box)\b/.test(subject)) return { id: parts, kind: 'parts' };
  if (hardwareWithExtras && ebayCategory === systems) return { id: systems, kind: 'systems' };
  if (accessory.test(partSubject)) return { id: parts, kind: 'parts' };
  if (software.test(subject)) return { id: other, kind: 'other' };
  if (ebayCategory === systems || (hardware.test(subject) && !ebayCategory)) {
    return { id: systems, kind: 'systems' };
  }
  if (ebayCategory === manualsAndMerch) return { id: other, kind: 'other' };
  return { id: ebayCategory, kind: ebayCategory === parts ? 'parts' : 'other' };
}

function searchError(status, code, error) {
  return Response.json({ code, error, priceGuideAvailable: false, results: [] }, {
    status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // --- Classic site proxy ---
    // Intercept /classic/* paths to serve over HTTP for old browsers.
    if (url.pathname.startsWith('/classic')) {
      try {
        var fetchPath = url.pathname;
        if (fetchPath === '/classic' || fetchPath === '/classic/') {
          fetchPath = '/classic/index.html';
        }
        const ghUrl = 'https://raw.githubusercontent.com/cooperman411/AteBitTech/main' + fetchPath;
        const ghResp = await fetch(ghUrl);
        if (!ghResp.ok) {
          return new Response('Not found', { status: 404, headers: corsHeaders });
        }
        var ct = 'text/html; charset=utf-8';
        if (fetchPath.endsWith('.css')) ct = 'text/css; charset=utf-8';
        else if (fetchPath.endsWith('.js')) ct = 'text/javascript; charset=utf-8';
        else if (fetchPath.endsWith('.png')) ct = 'image/png';
        else if (fetchPath.endsWith('.gif')) ct = 'image/gif';
        else if (fetchPath.endsWith('.jpg') || fetchPath.endsWith('.jpeg')) ct = 'image/jpeg';
        else if (fetchPath.endsWith('.svg')) ct = 'image/svg+xml';
        else if (fetchPath.endsWith('.ttf')) ct = 'font/ttf';
        else if (fetchPath.endsWith('.ico')) ct = 'image/x-icon';
        return new Response(ghResp.body, {
          headers: { 'content-type': ct, 'cache-control': 'public, max-age=3600' }
        });
      } catch (e) {
        return new Response('Proxy error', { status: 500, headers: corsHeaders });
      }
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== 'GET') {
      return searchError(405, 'METHOD_NOT_ALLOWED', 'Use GET to search.');
    }

    const query = url.searchParams.get('q')?.trim();
    if (!query) return searchError(400, 'MISSING_QUERY', 'Enter a search term.');

    const requestedCategory = url.searchParams.get('category');
    const category = Object.hasOwn(KNOWN_CATS, requestedCategory) ? requestedCategory : '';
    const requestedMarketplace = url.searchParams.get('marketplace');
    const marketplace = Object.hasOwn(MARKETPLACES, requestedMarketplace) ? requestedMarketplace : 'EBAY_US';
    const marketInfo = MARKETPLACES[marketplace];
    const auctions = url.searchParams.get('mode') === 'auction';
    const buyingFormat = auctions ? AUCTION : FIXED_PRICE;
    const cacheKey = new Request('https://cache.local/?' + new URLSearchParams({
      q: query, cat: category, mkt: marketplace, format: buyingFormat, v: 'active-v3'
    }));

    try {
      const cached = await caches.default.match(cacheKey);
      if (cached) return cached;
    } catch {
      // A cache failure should not interrupt a search.
    }

    if (!env.EBAY_APP_ID || !env.EBAY_CERT_ID) {
      return searchError(503, 'SEARCH_UNAVAILABLE', 'Listing search is temporarily unavailable.');
    }

    try {
      const credentials = btoa(env.EBAY_APP_ID + ':' + env.EBAY_CERT_ID);
      const tokenResp = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: 'Basic ' + credentials
        },
        body: new URLSearchParams({ grant_type: 'client_credentials', scope: EBAY_SCOPE }),
        signal: AbortSignal.timeout(10000)
      });
      if (!tokenResp.ok) throw new Error('eBay OAuth failed');
      const { access_token: accessToken } = await tokenResp.json();
      if (!accessToken) throw new Error('eBay OAuth returned no access token');

      const browseUrl = new URL('https://api.ebay.com/buy/browse/v1/item_summary/search');
      browseUrl.search = new URLSearchParams({ q: query, limit: String(PAGE_SIZE), filter: `buyingOptions:{${buyingFormat}}`, fieldgroups: 'EXTENDED,FULL' });
      if (category) browseUrl.searchParams.set('category_ids', category);
      const searchResp = await fetch(browseUrl, {
        headers: {
          Authorization: 'Bearer ' + accessToken,
          'X-EBAY-C-MARKETPLACE-ID': marketplace
        },
        signal: AbortSignal.timeout(10000)
      });
      if (!searchResp.ok) throw new Error('eBay Browse failed');
      const data = await searchResp.json();
      if (data?.errors?.length || (!Array.isArray(data?.itemSummaries) && data?.total !== 0)) {
        throw new Error('eBay Browse returned an unexpected response');
      }
      const items = data.itemSummaries || [];

      const results = [];
      const seen = new Set();
      for (const item of items) {
        const buyingOptions = Array.isArray(item.buyingOptions) ? item.buyingOptions : [];
        if (!buyingOptions.includes(buyingFormat) || !item.itemWebUrl || !item.title) continue;

        let listingUrl;
        try {
          listingUrl = new URL(item.itemWebUrl);
        } catch {
          continue;
        }
        if (listingUrl.protocol !== 'https:') continue;

        // Browse variation IDs may share the same public listing.
        const legacyId = listingUrl.pathname.match(/\/itm\/(?:[^/]+\/)?(\d+)\/?$/)?.[1];
        const listingId = legacyId || item.itemId || listingUrl.origin + listingUrl.pathname;
        if (seen.has(listingId)) continue;

        const classification = classifyItem(item);
        if (!classification.id) continue;
        seen.add(listingId);

        const bidCount = Number.isInteger(item.bidCount) && item.bidCount >= 0 ? item.bidCount : null;
        const endTime = Date.parse(item.itemEndDate);
        const endsAt = Number.isFinite(endTime) ? item.itemEndDate : null;
        if (auctions && endsAt && endTime <= Date.now()) continue;

        let amount = item.price;
        if (auctions) {
          // A listing offering both formats can carry a separate Buy It Now price.
          const startingPrice = bidCount === 0 && !buyingOptions.includes(FIXED_PRICE) ? item.price : null;
          amount = item.currentBidPrice ?? startingPrice;
        }
        const price = Number(amount?.value);
        for (const [key, value] of Object.entries(TRACKING_PARAMS)) {
          listingUrl.searchParams.set(key, value);
        }

        results.push({
          title: item.title,
          price: Number.isFinite(price) && price > 0 && amount?.currency ? price : null,
          currency: amount?.currency || marketInfo.currency,
          image: item.image?.imageUrl || item.thumbnailImages?.[0]?.imageUrl || '',
          url: listingUrl.href,
          condition: item.condition || 'Unknown',
          conditionId: item.conditionId || '',
          category: KNOWN_CATS[classification.id],
          catName: KNOWN_CATS[classification.id],
          categoryId: classification.id,
          listingKind: classification.kind,
          brand: item.brand || '',
          buyingOptions,
          ...(auctions ? { bidCount, endsAt } : {})
        });
      }

      const response = Response.json({
        query,
        priceGuideAvailable: false,
        marketplace,
        marketplaceName: marketInfo.name,
        currency: marketInfo.currency,
        currencySymbol: marketInfo.symbol,
        results,
        mode: auctions ? 'auction' : 'fixed-price',
        sampleLimited: Boolean(data.next) || data.total > items.length,
        cached_at: new Date().toISOString()
      }, { headers: { ...corsHeaders, 'Cache-Control': auctions ? 'public, max-age=30' : 'public, max-age=300' } });

      try { await caches.default.put(cacheKey, response.clone()); } catch {}
      return response;
    } catch {
      return searchError(502, 'EBAY_UNAVAILABLE', 'eBay listings are temporarily unavailable. Try again shortly.');
    }
  }
};
