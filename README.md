# Alex Cojocaru

A minimal personal website. The public homepage uses plain HTML and CSS with a
small JavaScript animation control; no build step or dependencies.

## Local preview

From this directory, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://localhost:8000>. Edit `index.html` for content and `styles.css`
for appearance. The site uses Iowan Old Style when installed, with Source Serif 4
via Google Fonts as the web fallback and system serif fonts if it cannot load.

The introduction includes a hand-drawn neuron on a dot grid, built as an inline
SVG and animated with CSS. Three incoming spikes travel along its dendrites,
build up in the cell body, and trigger one outgoing spike along the axon.
`drawing.js` handles pause/play and stops motion while the drawing is offscreen.
Reduced-motion preferences, printing, and disabled JavaScript show a still drawing.

The previous computer animation is preserved at `drawings/computer.html`, including
its original SVG, spike plot, and pause/play controls. Open that page to preview it.
Both drawings use the shared stylesheet and animation controls.

The original bachelor's date range was `2021 - 2014`. The page shows only
the start year until the correct end year is confirmed.

## Private wishlist

The separate `wishlist/` page has no link from the homepage. Open
<http://localhost:8000/wishlist/> for a local preview, or append `wishlist/`
to the published site's base URL. It asks search engines not to index it.

The page has an ordered wishlist, a thin separator, and **Board game suggestions**
in three columns (stacked on smaller screens). It inherits the homepage's font.
To edit the content and its order, update `.private/wishlist.json` locally:

```json
{
  "title": "A personal reminder",
  "items": [
    { "name": "Item name", "url": "https://example.com/item" }
  ],
  "boardGames": [
    {
      "title": "4+ player games",
      "items": [ { "name": "Game name" } ]
    },
    { "title": "2 player games", "items": [] },
    { "title": "Party games", "items": [] }
  ]
}
```

Each item's `url` is optional. Names without a URL appear as plain text.
The optional `title` replaces the page heading after unlocking and is encrypted
alongside the lists. Locking the page restores the generic Wishlist heading.
The earlier single-array source format is also supported.

Then run the builder with Node.js 22 or newer (no packages to install):

```sh
node scripts/build-wishlist.mjs
```

The first run creates an empty source list and generates a random password if
these files do not exist. The password is in `.private/wishlist-password.txt`.
Keep it in a password manager and share it only with people who should see the
list. To change it, replace that file with a non-empty single-line password or
passphrase, then run the builder again. A long, unique passphrase is recommended.

Commit and publish `wishlist/data.json` along with the page files. Keep
`.private/` out of Git and deployment uploads; it contains the readable list
and password. It is ignored by Git. The local Python preview server can serve
these files, so use it only on your own machine, bound to localhost:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

The builder encrypts the items with AES-256-GCM and a password-derived key
(PBKDF2-SHA-256, 600,000 iterations) using the platform Web Crypto API. The
browser decrypts them only after a successful password entry. No readable
items, password, or decryption key are published or saved in browser storage.
Refreshing the page or choosing **Lock wishlist** locks it again.

This works on static hosting without a server or a build step for the main
site. The password page and encrypted data remain publicly accessible; the
password protects the content. Use HTTPS in production; Web Crypto also works
on localhost for previewing. See the [Web Crypto API documentation](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt).

Keep a backup of the local source and password. A fresh checkout contains only
the encrypted data; restore both private files before rebuilding an existing
wishlist. Changing a password does not revoke copies someone already unlocked.

Run the wishlist checks with `node --test scripts/wishlist.test.mjs`.

## Remove `/website` from the GitHub Pages URL

The current repository, `alexcojocaru2002/website`, is a project site. GitHub
Pages gives project sites a URL containing the repository name:

<https://alexcojocaru2002.github.io/website/>

To serve the personal website at <https://alexcojocaru2002.github.io/>:

1. Check that the account does not already have a repository named
   `alexcojocaru2002.github.io`. GitHub allows one user site per account.
2. In this repository's **Settings → General → Repository name**, rename
   `website` to `alexcojocaru2002.github.io`.
3. Under **Settings → Pages**, confirm the publishing source. For this static
   site, choose **Deploy from a branch**, select the branch containing these
   files, and select **/ (root)** as the folder.
4. Update the local remote after renaming:

   ```sh
   git remote set-url origin git@github.com:alexcojocaru2002/alexcojocaru2002.github.io.git
   ```

5. Push the updated files to the selected publishing branch and wait for the
   Pages deployment to finish.

Stylesheet URLs are relative and section links use fragments, so this source
works at `/`, `/website/`, or a custom domain without changing its asset paths.
The ML Blog keeps its separate `/ml-blog/` URL.

Renaming the repository does not redirect the old GitHub Pages URL. If keeping
the old `/website/` links working matters, create the user-site repository
separately and keep the existing `website` repository as a redirect page.

## Use a custom domain instead

GitHub Pages also supports a domain you own, without renaming this repository:

1. Register or use an existing domain.
2. Set it under **Settings → Pages → Custom domain** for this repository.
3. Follow GitHub's instructions to configure the domain's DNS records, verify
   the domain, and enable **Enforce HTTPS** once the certificate is available.

With branch publishing, GitHub saves the configured domain in a `CNAME` file.
Keep that file in the publishing branch. No `CNAME` is included here because
no custom domain has been selected.

References:

- [GitHub Pages site types](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [Renaming a repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository)
- [Managing a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
