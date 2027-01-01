# Buy List

Buy List is a second bookmark. It finds cheap TCGplayer listings for tournament playables you are missing or low on, best margin first. It works with Pokémon, One Piece, Lorcana and Riftbound.

It never buys anything. **Add all to cart** puts a seller's cards in your TCGplayer cart, **Open** takes you to a single listing, and you place the order.

Your stock is read live from your own TCGTracking account and passed to your TCGplayer tab. It is not saved to GitHub.

## Install

Copy this whole line. It is the bookmark's URL:

```
javascript:(function(){if(window.__byl){window.__byl.show();return}var T='https://tcgtracking.com',h=location.hostname;function run(c){window.__bylCode=c;var x=document.createElement('script');x.textContent=c;document.body.appendChild(x);x.remove()}if(/(^|\.)tcgplayer\.com$/.test(h)){var ok=0,m='Open TCGplayer with the Find deals button in Buy List on tcgtracking.com, and keep that tab open.';if(!window.opener){alert(m);return}addEventListener('message',function f(e){if(e.origin!==T||!e.data||!e.data.byl)return;ok=1;removeEventListener('message',f);window.__bylData=e.data;run(e.data.code)});window.opener.postMessage({bylHello:1},T);setTimeout(function(){if(!ok)alert(m)},8000);return}if(h!=='tcgtracking.com'){alert('Open tcgtracking.com (logged in), then click Buy List.');return}fetch('https://raw.githubusercontent.com/enzikami2/pick-list-data/main/buylist.js',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(c){if(c.indexOf('__byl')<0)throw 0;run(c)}).catch(function(){alert('Could not load Buy List. Check your connection and try again.')})})()
```

1. In Chrome, right-click the bookmarks bar and choose **Add page**.
2. Name: `Buy List`
3. URL: paste the line above, then **Save**.

## Use

1. On **tcgtracking.com**, signed in, click **Buy List**. It lists the playables you need.
2. Click **Find deals**. TCGplayer opens in a new tab.
3. In that tab, click **Buy List** again. Keep the TCGTracking tab open.

Change the rules under **Settings** in the TCGTracking tab. **Check again** can run every 3, 6 or 12 hours while both tabs stay open.

## Default rules

- Cards in at least 25% of lists for the top 25 decks
- Near Mint, English, 3 or more sold per day, seller rating 98% or higher
- At least 30% margin after 6% sales tax on the purchase and keeping 78% of the sale price
- Photo listings are shown separately, because they can be a different version or damaged
- Mass quantity: sellers with 40 or more of one card and free shipping over $5
- **Best buys** come first: at least $0.50 profit per card and 15% margin after tax, ranked by total profit and sales speed. They include your own fast sellers (6 or more sold in 90 days and running low), not only tournament playables
