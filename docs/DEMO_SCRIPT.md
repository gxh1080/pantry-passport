# Demo video script (about 5–7 minutes)

Tip: before recording, open **My Passport → Load sample journey** so every chart has data.

## 1. Hook + concept (30 sec): Originality
- "Most recipe sites are just lists. Pantry Passport turns cooking into travel: every cuisine you cook earns a passport stamp."
- Show the home page hero and the passport card.

## 2. Storytelling + visualization (1.5 min)
- Scroll through **Chapter 1**. Click cuisine chips to compare flavor fingerprints, and point out that the insight sentence updates from the data.
- **Chapter 2**: hover over bubbles (time vs. calories, size = spice). Click one to open that recipe.
- Explain the design choice: "I told the story in chapters so the data is revealed gradually instead of all at once."

## 3. Browsing + innovation (1 min)
- Recipes page: search, time slider, sort, favorites. Point out that the URL updates so filters can be shared.
- **Pantry matcher**: type `eggs, garlic, onion, tomatoes` and show the ranked % match and missing ingredients.

## 4. Recipe page + cook mode (1 min)
- Use the servings scaler (amounts become fractions). Show the flavor radar vs. the cuisine average, and the macro doughnut.
- Start **cook mode**, go to a step with a time, start the timer, then finish and use **"Finish & stamp"** to rate it. Show the "New stamp! +XP" toast.

## 5. Gamification dashboard (45 sec)
- My Passport: level/XP bar, stamps animating in, badges, streak, and the 4 charts.
- "Your taste profile chart suggests the flavor you cook least, to nudge you to try something new."

## 6. CRUD + database (45 sec)
- Add a recipe and show the live radar while dragging the sliders. Save it, then edit and delete.
- Refresh to show the data persists. Briefly show MongoDB Atlas collections (`recipes`, `cooks`).

## 7. Under the hood (45 sec): Express + deployment
- Show `server.js` (middleware order), `routes/`, the validation middleware and the error handler.
- Show `/api/health` on the live Render URL returning `"store":"mongodb"`.

## 8. Wrap-up (15 sec)
- Design choices: warm "travel journal" palette, serif headings, a mobile-first responsive layout, accessible semantic HTML.
- What I'd add next: user accounts, so each person has their own passport.
