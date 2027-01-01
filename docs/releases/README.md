# Release notes

One file per version. The text is used as it is on the [releases page](https://github.com/Silberkorn/late-apex-rc/releases), so the file and the page never differ.

## Order of the sections

Leave out what does not apply, except Compatibility and Downloads.

1. **Compatibility:** What happens to saved data? What has to be done by hand?
2. **Who Should Update:** who benefits, and why
3. **Highlights:** one `###` heading per topic, two or three sentences from the driver's point of view, a screenshot if there is something to see
4. **Changes:** everything smaller as a list, with issue or pull request numbers and names of contributors
5. **Known limitations**
6. **Downloads:** the table. Write “yes” only for builds that somebody has started.
7. **Full Changelog** link, then a short German summary in `<details>`

Link images by version tag (`raw.githubusercontent.com/…/v1.2.3/…`), otherwise old entries change when screenshots are replaced.

## Version numbers

Collect changes and release rarely. Normally only the last digit goes up (0.2.0 to 0.2.1), also for new features. The maintainer decides when the middle digit changes.

## Publishing

1. Set the version with `npm version X.Y.Z --no-git-tag-version` and in `godot/project.godot`, write `vX.Y.Z.md`, commit, push, and wait for the checks.
2. Build all packages from a fresh clone with `tools/godot/pakete.sh` and start the one for your system with an empty data folder.
3. Create the release as a draft with the title `LateApexRC X.Y.Z` and the tag `vX.Y.Z`, upload the packages, compare the checksums, then publish it as a pre-release.
4. To correct an entry, change the file first: `gh release edit vX.Y.Z --notes-file docs/releases/vX.Y.Z.md`
