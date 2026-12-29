# Discord announcements setup

Your league data is kept. You add two tables, two functions and four secrets.
**Do not run the older SQL files or `seed.sql` again.**

Optional backup first: Supabase > Table Editor > open a table > Export to CSV.

## 1. Database
Supabase > SQL Editor > New query. Paste all of
`supabase/migrations/20261229000000_discord_announcements.sql` and press **Run** (once).

## 2. Create the bot
1. Open https://discord.com/developers/applications > **New Application**. Name it, for example, `TSL Updates`.
2. **General Information**: copy the **Public Key**.
3. **Bot**: press **Reset Token** and copy the token. It is a password: never share it or put it in the website files.
4. **OAuth2 > URL Generator**: tick `bot`, then **View Channels**, **Send Messages**, **Embed Links**.
   Open the link at the bottom and add the bot to your server. No privileged intents are needed.

## 3. Get the channel ID
Discord > User Settings > Advanced > turn on **Developer Mode**. Right-click your
announcements channel > **Copy Channel ID**. Check that the bot can see and write there.

## 4. Add the secrets
Supabase > Edge Functions > Secrets:

| Name | Value |
| --- | --- |
| `DISCORD_BOT_TOKEN` | the token from step 2 |
| `DISCORD_PUBLIC_KEY` | the Public Key from step 2 |
| `DISCORD_CHANNEL_ID` | the ID from step 3 |
| `SITE_URL` | `https://tsl-website-beta.vercel.app` |

## 5. Deploy the two functions
In a terminal, inside the project folder. `YOUR_REF` is the first part of your
Supabase project address (`https://YOUR_REF.supabase.co`).

```
npx supabase login
npx supabase functions deploy announce --no-verify-jwt --project-ref YOUR_REF
npx supabase functions deploy discord-interactions --no-verify-jwt --project-ref YOUR_REF
```

## 6. Connect the buttons
Developer Portal > your application > **General Information** >
**Interactions Endpoint URL**:

```
https://YOUR_REF.supabase.co/functions/v1/discord-interactions
```

Press **Save**. Discord tests the address, so steps 4 and 5 must be done first.

## 7. Update the website
Upload the new project files the same way you did the first time. Keep your Vercel
environment variables as they are. If you edited any files yourself, keep a copy first.

## 8. Use it
1. Sign in to `/admin` > **Announce** > **Post the sign-up message**.
2. Members press **Turn on DMs** on that message.
3. Choose what was updated, edit the text, and press **Send announcement**.

Test it with only yourself signed up before telling everyone.

## Good to know
- The bot shows as offline in Discord. That is normal; it only works when you press Send.
- DMs go out a few at a time (about one per second). Keep the page open; if you close it,
  press **Continue** under "Sent before".
- Members who block DMs from your server count as "failed".
- Only administrators can send. Each send reaches at most 1,000 members.
