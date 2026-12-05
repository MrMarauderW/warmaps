# Owner setup

One-time steps for the person who runs the campaign site. Players don't need any of this.

## 1. Publish the site

1. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
2. After a minute or two the map is live at `https://<your-user>.github.io/warmaps/`.

## 2. First save creates the campaign branch

Campaigns are saved on a separate branch called `data`, so the site's own history on `main` stays clean.

You don't create it yourself. The first time you log in on the map and press **Save**, the `data` branch is created and your current campaign is moved onto it. From then on every save from the map lands on `data`, and `main` only changes when the site itself is updated.

In GitHub Desktop you only see `main`. To browse campaign history, open **Menu (⋯) → Change history on GitHub** on the map.

## 3. Lock the site so editors can only change campaigns

Do this before inviting anyone you don't know well.

1. **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
2. Name: `Protect site`. Enforcement status: **Active**.
3. **Bypass list → Add bypass → Repository admin**. That's you.
4. **Target branches → Add target → Include default branch**.
5. Tick **Restrict updates**, **Restrict deletions** and **Block force pushes**. Then **Create**.

Invited editors can still save campaigns (the `data` branch) but can't change the site.

## 4. Optional: invite editors

Only needed if players will edit the map themselves. If you run the campaign as GM, skip this step and step 5.

**Settings → Collaborators → Add people**. They accept the invite, open the map and press **Log in to edit**.

## 5. Optional: "Log in with GitHub" instead of tokens

Only worth it if you invited editors in step 4.

Without this, editors log in by pasting a GitHub token (the login window explains how). With it, they press one button and approve on GitHub. It takes about 15 minutes, once.

**a. Create a GitHub App**
1. github.com → your picture → **Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Name: `Warmaps <your-user>`. Homepage URL: your map's address.
3. Untick **Webhook → Active**.
4. Tick **Enable Device Flow**.
5. **Permissions → Repository permissions → Contents: Read and write**. Leave everything else as it is.
6. **Where can this GitHub App be installed?** Choose *Any account* if other groups will use your map, otherwise *Only on this account*.
7. **Create GitHub App**. Copy the **Client ID**.
8. **Install App** (left menu) → your account → **Only select repositories → warmaps → Install**.
   Copy the address of the app's public page (`https://github.com/apps/<app-name>`), then add `/installations/new` to the end.

**b. Create the login helper (free Cloudflare account)**
1. dash.cloudflare.com → **Workers & Pages → Create → Create Worker** → name it `warmaps-login` → **Deploy**.
2. **Edit code**, replace everything with the contents of `login-helper/worker.js` from this repo, then **Deploy**.
3. **Settings → Variables and Secrets → Add**:
   - `CLIENT_ID` = the Client ID from step a.7
   - `ALLOWED_ORIGIN` = `https://<your-user>.github.io`
4. Copy the Worker's address, for example `https://warmaps-login.<you>.workers.dev`.

**c. Connect the map**
In `js/config.js`, fill in:

```
auth: {
  clientId: '<Client ID>',
  proxy: 'https://warmaps-login.<you>.workers.dev',
  appInstallUrl: 'https://github.com/apps/<app-name>/installations/new',
},
```

Commit and push. The login window now shows **Log in with GitHub**.

Trade-off: logins from the app only reach repos where the app is installed and only their contents, which is much safer than a token. You do have one extra free service to keep running.

## Other groups using your map

Another group doesn't copy this repo. They:
1. Create a new **public** repository (for example `our-campaigns`) and tick **Add a README file**.
2. Open `https://<your-user>.github.io/warmaps/?repo=<their-user>/our-campaigns`, log in and create their first campaign.
3. Invite their own players to *their* repository and share that link.

They always get your latest version of the map, and their campaigns live only in their repo. If you set up step 5, they also install your GitHub App on their repo.
