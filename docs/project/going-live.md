# Going live on Cloudflare Pages

The steps for Vedansh, in order. Button names are from Cloudflare's own help pages, read on 1 January 2027. The free plan is
enough, and no card is needed for any of this.

**Online since 1 January 2027**, as a Cloudflare **Worker with static files**, not as a Pages project. It serves the same files and
headers, and it's free too. `wrangler.jsonc` holds its settings: the folder, and our own "not found" page.

- Every push to `main` goes live by itself, about a minute later. The repository is connected under **Settings > Builds**.
- `https://semiconductor.vedansh.cv` was attached on 2 January 2027. The first address, `https://semiconductor.thedeviser.workers.dev`,
  opens the same site.
- Some company networks block an address this new until their filter has sorted it into a category. If it's blocked at work, try it
  on a phone with mobile data before looking for a fault.

Steps 1 and 2 are done. They're kept for anybody who starts from nothing with Pages.

## 1. Connect the repository

1. In the Cloudflare dashboard, open **Workers & Pages**.
2. Select **Create application**.
3. At the bottom, select the link that continues to Pages (**Get started** or **Continue to Pages**), then
   **Import an existing Git repository**.
4. Select **GitHub**. When GitHub asks which repositories, choose **Only select repositories** and pick `semiconductor`.
5. Select the repository, then **Begin setup**.
6. Fill in:

| Field | What to put |
| --- | --- |
| Project name | `semiconductor`. It's probably taken already, and any name will do: visitors won't see it. Always use the exact `.pages.dev` address that Cloudflare shows you |
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | leave empty |
| Environment variable | `SITE_URL` = `https://semiconductor.vedansh.cv` |
| Environment variable, once there is a PostHog project | `POSTHOG_KEY` = the project's public token, which starts with `phc_` |
| Environment variable, with it | `POSTHOG_HOST` = `https://us.i.posthog.com`. The shared project, Vedansh CV, is in the US region |

The public token is meant to be seen in a page. One that starts with `phx_` is private: never put it there, and the build ignores it.
Without `POSTHOG_KEY` nothing is counted and the question isn't asked. To change projects, change the two values and deploy again.

7. Select **Save and Deploy**, and wait for the address that ends in `.pages.dev`. Open it: the hall should be there.

## 2. Your own address

1. Open the project, then **Custom domains**, then **Set up a custom domain**.
2. Type `semiconductor.vedansh.cv` and select **Continue**. Do this before you touch the domain's records.
3. Where are the records of vedansh.cv kept?
   - **At Cloudflare:** confirm. Cloudflare adds the record itself.
   - **Somewhere else:** add one record there. Type `CNAME`, name `semiconductor`, value the project's address ending in
     `.pages.dev`. The rest of vedansh.cv, and its mail, stay as they are.

From then on every push to `main` goes live by itself. Work in progress stays on `next`, which gets a preview address that
anybody with the link can open.

## 3. The switches

All in `site.json`, one file, and the pages follow.

| Switch | When |
| --- | --- |
| `donate` | You have a donation link. Until then that part of the page is hidden |
| `lettersOpen` | Letters about ideas and partnerships may come to the contact address |
| `repositoryOpen` | The repository is public. The licence is already in |
| `researchOpen` | You've read the research paper and want it on the site |
| `posthog.key` | Filled in since 2 January 2027 with the public token of the shared project. Before the repository goes public, move it to the build settings above, or every copy of the site would count into it. **Discard client IP data** is already on in the shared project, so there's nothing to do |
| `posthog.countArrivals` | Off. On, every arrival is counted without asking, and the privacy page says so by itself |
| `cloudflareCounts` | Before you enable Web Analytics under **Metrics**. Without it the page's own security rules block the counter |

Search engines are welcome since 2 January 2027. The build writes `robots.txt` and `sitemap.xml` and gives each page its one true address, all from
`SITE_URL`. The score page and the "not found" page stay out. To hide the site again, add `X-Robots-Tag: noindex` under `/*` in `public/_headers`.

## What a visitor costs

Nothing. Cloudflare's price page says that requests for files like ours are free and unlimited, on the free plan too, and the
site has no server of its own.

| | Measured on the finished build, compressed |
| --- | --- |
| First screen | about 0.4 MB in 17 files |
| One piece with its instruments | about 10 to 12 MB in some 25 files |
| The camera, if used | about 10 MB more |
| The same visitor again | nearly nothing: the browser keeps sounds and the tracking model for 30 days |

Limits of the free plan that matter here: 500 builds a month, one at a time; 20,000 files, and we have 128; 25 MB for one
file, and our largest is 13.8 MB.

What it shows you: the **Metrics** page gives page views and visits once Web Analytics is on. How many people finish a
performance, which pieces they choose and what they thought comes only from PostHog, and only from people who said yes.

## Reading the numbers in PostHog

Every event has `site: semiconductor.vedansh.cv` and `$host`, so several sites can share a project. Nothing is sent before a visitor says yes
after the bow, so these are the visits of people who finished a piece and agreed, not all visits.

| Event | What it says |
| --- | --- |
| `$pageview` | `page`, `$referring_domain`, `device`, and the `utm_` labels of a link that you spread yourself |
| `performed` | `piece`, `place`, `players`, `way` (camera, pointer or keys), `friends`, `fun` |
| `donate_click` | `place`: the page it was pressed on. Starts by itself once there is a donation link |
| `support_click` | `link` and `place` |
| `vedansh_click` | The link back to vedansh.cv: Vedansh's name at the foot of the title screen and on the support page |

To see which link brought performances, break `performed` down by the session's **Entry UTM source**. Put labels on links like this:
`https://semiconductor.vedansh.cv/?utm_source=instagram&utm_campaign=launch`. Letters, numbers, spaces and `. + ~ -` only.
