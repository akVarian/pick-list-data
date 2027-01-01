# Pick List for TCGTracking

Pick List is a bookmark that runs on **tcgtracking.com**. It compares your TCGTracking inventory with current tournament top decks and recent sales, then lists the cards worth pulling from your bulk.

It works with **One Piece, Pokémon, Lorcana and Riftbound**.

With **Sift**, your phone camera scans each card. A sound plays if the card is on your pick list. No sound means it goes to bulk.

See also [Buy List](BUYLIST.md), which finds cheap listings for the playables you are missing.

For picking orders on your phone, see [Assisted Pick](ASSISTEDPICK.md).

---

## What you need

- A **TCGTracking** account with your inventory in it.
- For Sift only: a **New Scan+** API key from [newscanplus.com](https://newscanplus.com) (Account page).
- Chrome on a computer or an Android phone.

---

## 1. Install the bookmark

Copy this whole line. It's the bookmark's URL:

```
javascript:(function(){if(window.__ptl){window.__ptl.show();return}var U='https://raw.githubusercontent.com/enzikami2/pick-list-data/main/picklist.js';function run(c){var x=document.createElement('script');x.textContent=c;document.body.appendChild(x);x.remove()}fetch(U,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(c){if(c.indexOf('__ptl')<0)throw 0;try{localStorage.setItem('ptl_full',c)}catch(e){}run(c)}).catch(function(){var c=localStorage.getItem('ptl_full');if(c)run(c);else alert('Could not load Pick List. Check your connection and try again.')})})()
```

**Computer (Chrome)**
1. Right-click the bookmarks bar → **Add page…**
2. Name: `Pick List`
3. URL: paste the line above → **Save**

**Android phone (Chrome)**
1. Open any page and tap **☆** to bookmark it.
2. Tap **Edit**. Set the name to `Pick List` and replace the URL with the line above. Save.

The bookmark downloads the latest Pick List each time you run it, so you never need to reinstall it for updates. When you're offline, it uses the last copy it saved.

---

## 2. Open Pick List

1. Log in at **tcgtracking.com**.
2. **Computer:** click the **Pick List** bookmark.
   **Phone:** tap the address bar, type `Pick List`, then tap the ☆ **Pick List** suggestion. (Opening it from the bookmarks menu doesn't work on Android.)
3. Pick your game from the menu at the top left.

The first time, it loads your inventory and the top-deck data. This can take a minute.

---

## 3. Set your rules (Settings)

Open **Settings**. Your choices are saved separately for each game on each device.

**Printing / Sets / Rarity**: choose which printings, sets and rarities to include. *Hide alt arts / special prints* removes the special versions. *Include runes* (Riftbound) adds runes, which are hidden by default.

**Top decks**: picks cards that are played in current tournaments.
- *Top leaders / decks*: how many of the top decks to use.
- *Card in at least (% of lists)*: how often a card must show up in those decks.
- *Deck needs public lists*: skips decks with too few published lists.
- *Always pick top-deck cards… unless you have at least X*: your stock limit for playables.
- *Include top-deck cards you don't stock*: also lists playables you have none of.

**Replenish**: restocks cards that sell.
- *Restock cards that sold*: turns this on.
- *Sold at least (90 days)* and *…and you have under*: how many sales, and the stock level below which to restock.
- *Ignore sales (stock limit only)*: lists every card you have fewer of than your limit, including cards you've never stocked.

**Data**
- *Refresh inventory*: reloads your TCGTracking stock.
- *Refresh top decks*: reloads tournament data.
- *Import Top Decks* (One Piece): adds Regional, Treasure Cup and store event decks from onepiecetopdecks.com.
  1. Open the newest **English** deck list on onepiecetopdecks.com and run the Pick List bookmark there.
  2. Tap **Copy decks**.
  3. Go back to Pick List on TCGTracking, choose One Piece, then **Settings → Import Top Decks**.

  Repeat whenever you want newer decks. Each import replaces the last one.
- *Save imports to GitHub* (repo owner only): with a key saved here, each import's card totals also go to this repo, and every device loads them. The key is a fine-grained token for this repo only, with **Actions: Read and write**. It stays in that browser. Without a key, imports stay on your device.
- *Copy settings* / *Paste settings*: copy your rules to another device.

---

## 4. Use the list

- Each card shows its set, number, rarity, and why it's on the list (top-deck, selling, low stock).
- **Computer:** click a card to mark it picked, and it drops off the list. Click it again to undo.
- **Phone:** tap a card to see it full screen. Tap **Mark picked** there.
- *Show picked cards* shows picked cards again. *Clear picked* resets them.
- **Export CSV** and **Print / PDF** save the list.

---

## 5. Sift with your phone camera

1. Tap **Sift**.
2. Open **API key & options**, paste your New Scan+ API key, and save it. You only do this once per device.
3. Tap **Start** and allow camera access.
4. Hold each card still under the camera. It scans automatically.
   - **Pick sound + "PICK"**: put it in your pick pile or tray.
   - **No sound ("Bulk")**: it goes to bulk.
   - **Unread sound**: the card wasn't recognized. Adjust it and try again, or tap the screen to scan.

**Options** (under API key & options):
- *Auto-scan when a new card sits still*: scans hands-free. Turn it off to scan by tapping.
- *Motion sensitivity*: lower it if it scans too often, raise it if it misses cards.
- *Soft tick for bulk cards*: a quiet click for bulk cards, so you know each scan happened.
- *Test pick sound* / *Test unread sound*: check your volume.

**6-card photo:** choose *6 cards* at the top of Sift to read several cards at once.
0. Mount the phone straight above the table. Move the **Zoom** slider until 6 cards fit the dashed outlines. Pick another lens or webcam from the camera menu if you have more than one. Both are remembered.
1. Lay out up to 6 cards in the outlines, flat and not overlapping, then tap the picture. Keep the cards still until it says the photo is taken.
2. The photo freezes. **Green** = pull it (with the tray slot if Tray is on), **gray** = bulk, **red ?** = not sure, so leave it out for the next photo. A card with no outline wasn't found.
3. Tap again for the next cards. **Retake** throws away that photo and its counts.

**Stock limits while sifting:** turn on *Count Sift picks toward stock limits* in Settings. Each pick counts toward that card's limit, and once the limit is reached, more copies go to bulk ("Limit reached"). Counts are kept between sessions. Use **Reset Sift counts** to start over.

---

## 6. Tray view

If you sort picks into two 25-slot trays (A and B, 50 slots per set), tap **Tray**.

- Cards get slots by set: A1–A25, then B1–B25.
- Slots 1–20 are the 5×4 grid, 21–24 are the four small slots at the top right, and 25 is the big slot at the bottom right.
- While sifting, the result shows the slot to use, e.g. **PICK → A7**.
- On a phone, tap **Full screen** to see the tray sideways with bigger slots, even if your phone's auto-rotate is off. Tap **Exit** to go back.

---

## Where the top-deck data comes from

This repo updates the tournament data automatically every 6 hours:

- One Piece and Pokémon: Limitless (tournaments since the newest set came out; One Piece goes by the newest main OP set and skips Extra format)
- Lorcana: InkDecks
- Riftbound: RiftDecks

Card details such as rarity, set and images come from the TCGTracking open API.

---

## Troubleshooting

- **Nothing happens on the phone**: run the bookmark by typing its name in the address bar, not from the bookmarks menu.
- **"Could not load Pick List"**: check your connection and run it again.
- **Top decks still loading**: tap **Refresh top decks** in Settings.
- **Camera blocked**: allow camera access for tcgtracking.com in Chrome's site settings, then tap Start.

## Privacy

Your settings, picks, Sift counts and API key are saved in your own browser. Other users of this tool never see them. Sift sends card photos to New Scan+ to identify them.
