FitWise: Meals, Budget & Fitness - free offline PWA (plain HTML/JS, no dependencies, accounts, server or build step)

Run:     cd mealprep, then: npx http-server -p 8080 -c-1 (or python -m http.server 8080)   -> open http://localhost:8080
Install: needs https or localhost. Host this folder free on GitHub Pages / Netlify / Cloudflare Pages,
         then use "Install app" (Chrome) or "Add to Home screen" (iPhone).
Prices:  from the parent folder run: node update-prices.js   (free; reads the DA report for Mandaue),
         then upload this folder again. It also changes the cache name for you.
Files:   prices.js = Mandaue market prices, core.js = meal and budget calculations, fit.js = fitness calculations and food list,
         style.css = colours, layout and motion, athlete.webp = Home picture, *.woff2 = fonts (see FONT-LICENSES.txt),
         app.js = main screens and storage, fitui.js = fitness screens, sw.js = offline support.
Test:    from the parent folder: node --test tests/core.test.js tests/fit.test.js
Offline: works after first load. If you edit files, raise the cache number in sw.js.
Data:    stored only on this device and at this web address. Moving to a new address or phone?
         Use More > Save backup on the old one, then Restore backup on the new one.
