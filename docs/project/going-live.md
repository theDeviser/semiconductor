# Going live on Cloudflare Pages

The steps for Vedansh, in order. Button names are from Cloudflare's own help pages, read on 1 January 2027. The free plan is
enough, and no card is needed for any of this.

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
| Project name | `semiconductor` (if it's taken, any name will do: visitors won't see it) |
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | leave empty |
| Environment variable | `SITE_URL` = `https://semiconductor.vedansh.cv` |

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
| `repositoryOpen` | The repository is public, and the licence is in |
| `researchOpen` | You've read the research paper and want it on the site |
| `posthog.key` | You have a PostHog project. In its settings, also turn on **Discard client IP data** |
| `cloudflareCounts` | Before you enable Web Analytics under **Metrics**. Without it the page's own security rules block the counter |

Search engines stay out until `X-Robots-Tag` is removed from `public/_headers` and the `robots` line from the pages.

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
