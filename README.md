# Pandas Kitchen

A private family recipe book that runs on GitHub Pages.

- **This repo** holds only the website's code. No recipes, photos or keys are stored here.
- **pandas-kitchen-recipes** is a separate private repo. The site saves recipes, photos and videos there.

## Set up

1. **Settings > Pages** in this repo: deploy from branch `main`, folder `/ (root)`.
2. Create a fine-grained access key at https://github.com/settings/personal-access-tokens/new
   - Repository access: only `pandas-kitchen-recipes`
   - Permissions: Contents, **Read and write**
3. Open the site, tap "I'm setting up the kitchen" and paste the key. Never put the key in a file here.
4. In the site: Settings and sharing > Let someone in. Send the link, and tell them the password separately.

To shut everyone out, delete the key on GitHub. If a key expires, make a new one and send a new invite link.

## Limits

- Photos are shrunk to 1600 px. Uploaded videos can be up to 25 MB each. Use YouTube links for longer ones.
- GitHub recommends keeping a repo under 1 GB.
- Deleted recipes disappear from the site, but GitHub keeps old versions in the private repo's history.

## Making it public later

1. The recipes repo's history includes drafts and deleted items. If any should stay private, copy the current files into a fresh repo first and use that one.
2. Make the recipes repo public, and set `PUBLIC = true` in `config.js`.
3. Remove the `robots` line from `index.html` if you want search engines to find it.

Visitors can then look without signing in. Only people with an invite can edit.

Fonts: Yatra One and Mukta, SIL Open Font License.
