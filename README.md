# Moss & Moon library

Stickers and planner kits for [Moss & Moon](https://mossandmoon.netlify.app).
Whatever you put here shows up on the site by itself, usually within several
minutes. The site itself never needs a redeploy.

## Add a sticker

1. Open `stickers`, then the group you want.
2. Choose **Add file**, then **Upload files**, and pick your images.
3. Choose **Commit changes**.

The file name becomes the sticker's name, so `Rosy maple moth.png` shows as
"Rosy maple moth." Use PNG, SVG or WebP, under 1 MB each. For pixel art, end the
name with `pixel`, as in `Moth pixel.png`, to keep its edges crisp.

| Folder | Group on the site |
| --- | --- |
| `bugs` | Field bugs |
| `botanicals` | Botanicals |
| `charms` | Charms |
| `sky` | Moons & sky |
| `stamps` | Stamps & frames |

**A new group:** choose **Add file**, then **Create new file**, and type
`stickers/Winter birds/note.txt` as the name. Put any word in it and commit.
Then upload stickers to that folder. A group appears once it has a sticker.

## Add a planner kit

1. Choose **Add file**, then **Create new file**, and type
   `kits/Winter Notebook/details.txt` as the name.
2. Paste in the lines from `kits/_example-kit/details.txt`, change them to suit,
   and commit. A red mark is normal here, until the other files arrive.
3. Open that folder and upload `cover.png` with `digital.pdf`, `print.pdf`, or both.

## Two rules

- **Don't rename or delete a sticker that is live.** People's saved pages look for
  it by name. To hide one from the tray, add it to `retired.txt`.
- **Everything here is public,** including the original files.

## If something goes wrong

The **Actions** tab shows a green check when a change is live and a red mark when
it isn't. Open the red one to read what to fix. Nothing breaks meanwhile: the last
good library stays up.
