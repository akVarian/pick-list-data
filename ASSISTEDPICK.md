# Assisted Pick (phone)

Assisted Pick is a bookmark for TCGTracking's **Mobile Pick** page, the page the Assisted Pick QR code opens. It makes the page easier to use on a phone.

- **Compact view**: the card picture on the left, everything else in one box. The Pick button is hidden, since you swipe the picture to pick. The **▣** button in the top bar turns the compact view on or off.
- **Next-bin dot** next to the location: 🟢 the next card is in this same bin, 🔴 with a location means walk to that bin next.
- **MULTI**: when a bin has 2 or more cards left to pick, they are all listed with their slot circles. Tap a card in the list to see its picture.
- **✓ Pick all**: picks every card in the list, one at a time. Tap once to arm it, then again within 3 seconds.
- Fixes the **Summary** button and allows **pinch-zoom**.

Nothing is saved to GitHub.

## Install

Copy this whole line. It is the bookmark's URL:

```
javascript:(function(){if(window.__tap){window.__tap.show();return}var U='https://raw.githubusercontent.com/enzikami2/pick-list-data/main/assistedpick.js';function run(c){var x=document.createElement('script');x.textContent=c;document.body.appendChild(x);x.remove()}fetch(U,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(c){if(c.indexOf('__tap')<0)throw 0;try{localStorage.setItem('tap_full',c)}catch(e){}run(c)}).catch(function(){var c=localStorage.getItem('tap_full');if(c)run(c);else alert('Could not load Assisted Pick. Check your connection and try again.')})})()
```

**Android phone (Chrome)**
1. Open any page and tap **☆** to bookmark it.
2. Tap **Edit**. Set the name to `Assisted Pick` and replace the URL with the line above. Save.

The bookmark downloads the latest version each time you tap it, so you never need to reinstall it for updates. Offline, it uses the last copy it saved.

## Use

1. Scan the Mobile Pick QR code and open the link in **Chrome**.
2. Tap the address bar, type `Assisted Pick`, then tap the ☆ **Assisted Pick** suggestion.
3. Tap it again after you reload the page.

If you also have the old Tampermonkey version, turn it off so the two don't run together.
