# Chat Switch (a Chrome extension for claude.ai, for my own use)

From 20 turns in a claude.ai conversation, when my last message looks like a break (a short thanks such as "thank you" or "done", a change of topic such as "next" or "by the way", or a message that shares almost no words with the one before), it shows two buttons once the reply has finished: "Good place to stop, move" and "Keep going a bit longer" (since 0.2.8). If no break is found, it always asks by 25 turns. It never moves on its own. "Move" opens a new chat (in the same project, if the chat is in one) and sends: "Continuing '<previous title>'. Search my past chats, check what was decided and what is left, then start."

The interface text is in Japanese because I use claude.ai in Japanese. English translations of the two prompts are in the main README.

## Install
1. In Chrome, open `chrome://extensions` and turn on "Developer mode" (top right).
2. Click "Load unpacked" and choose this folder (`chat-switch-ext`).
3. Reload any open claude.ai tabs.

## Settings (top of `content.js`)
- `THRESHOLD = 20`: the turn count at which it starts waiting for a break (with no break, it asks at `THRESHOLD + REASK_AFTER` turns).
- `REASK_AFTER = 5`: turns until it asks even without a break. After "Keep going a bit longer", or after returning to the old chat and continuing, it waits for a break from the 2nd turn and always asks after this many turns.
- `RECENT_MS`: how recent a conversation must be for the prompt to appear just by opening it (24 hours).
- `JOIN_TURNS = 1`: the turn at which it starts asking whether to add the chat to a matching project.
- `MATCH_MIN = 0.4`, `MATCH_SHARE = 0.6`: how confident it must be before suggesting a project (higher means fewer suggestions and fewer mistakes).
- `CHAIN_SUGGEST = 5`: with no matching project, how many chats in one thread before it suggests a new project.

After changing a value, press the extension's reload button in `chrome://extensions`.

## Opening earlier and later chats
Click the extension icon in the toolbar to see the chats in the same thread as the last chat you viewed (chats linked by "Move"), oldest first, as links. The highlighted row is the last chat you viewed. Chats with no links show nothing.

## "Add this chat to '...'?"
After one turn in a chat outside a project, it checks which projects hold chats with similar titles and asks only when one project clearly fits. It checks again if the title changes. Opening an old chat does not trigger it. "Add" moves the chat into that project with the same request claude.ai uses for "Add to project" (since 0.2.7; if that fails, it shows the manual steps). It asks only once per thread.

How it picks the project was tested on the 341 chats in my account that are already in projects (2026-12-13, predicting each chat from the others). Matching words in project names: 10 correct out of 50 suggestions. Matching similar chat titles with the first cut-offs (0.8 / 0.75): 29 correct out of 34 (about 85%). In real use this made only 2 suggestions in a week, so on 2026-12-15 I tried 18 settings on 343 chats and lowered the cut-offs to 0.4 / 0.6 (0.2.6): 70 correct out of 91 (about 77%), with no suggestion for the other 252. The cut-offs were chosen on the same data, so real accuracy may be lower. Applied to the 1,341 chats outside projects, it would suggest a project for 178 (before: 47 of 1,326). Lower cut-offs dropped accuracy to 55–60%. It sometimes picks a project only because a long katakana word, such as a place name, matches.

## Records and export
- Records are kept only in `chrome.storage.local` and are never sent anywhere.
- From the toolbar icon, "Export records as CSV" saves one row per chat (time, turns, switches, links), and "Export events as CSV" saves events: prompts (offer), moves (switch), "Keep going" (cancel) and project suggestions (join_suggest / join_yes / join_no / join_moved / join_move_failed). In 0.1.0 it moved automatically after 5 seconds, so switch and cancel meant slightly different things then. Titles are included only when the box is checked. I keep exported files in `private/`.

## How it works, and caveats
- It counts turns on the branch currently shown, using the same site API that the claude.ai page uses (`/api/organizations/.../chat_conversations/...`). To pick a project, it also reads the chat list and the project list from the same site (titles are only compared, never saved or sent). The API is unofficial, so the extension can break when claude.ai changes; it then counts the messages on screen (an undercount in long chats).
- The prompt appears when the conversation moves forward in that tab, or when the last message is less than 24 hours old (so chats continued on my phone, or just reloaded, show it on opening). Opening a long chat from days ago does not. Ignoring the prompt changes nothing; it appears again if I keep going or come back from another chat.
- It works only in Chrome on a computer. It does not run in the phone app or the desktop app, and nothing is recorded there (turns are counted from claude.ai, so a chat continued on the phone is counted in full when opened in Chrome).
- It never creates a project, and it adds a chat to a project only when I press "Add".
