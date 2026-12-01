/**
 * The MSMCP release this site documents — the one place to bump it.
 *
 * The quickstart command, both client configs, the pinned documentation links
 * and the post-build assertions all derive from these values, so documenting a
 * new release is an edit here rather than a search for "1.0.2" across the page,
 * the verifier and its fixtures. The README keeps the release *history* (what
 * shipped when); that is narrative and is not derived from this file.
 */
export const RELEASE = {
  package: "msmcp",
  version: "1.0.2",
  python: "3.13",
  repo: "https://github.com/janusson/MSMCP",
};

/** `msmcp==1.0.2` — the pinned distribution every command installs. */
export const PINNED_PACKAGE = `${RELEASE.package}==${RELEASE.version}`;

/** The stdio server command: hero, quickstart, and both client configs. */
export const SERVER_COMMAND = `uvx --python ${RELEASE.python} --from ${PINNED_PACKAGE} msmcp`;

/** The same invocation as the `command`/`args` a client config needs. */
export const SERVER_ARGS = ["--python", RELEASE.python, "--from", PINNED_PACKAGE, "msmcp"];

export const UV_TOOL_COMMAND = `uv tool install --python ${RELEASE.python} ${PINNED_PACKAGE}`;
export const PIP_COMMAND = `pip install ${PINNED_PACKAGE}`;

export const PYPI_RELEASE_URL = `https://pypi.org/project/${RELEASE.package}/${RELEASE.version}/`;
export const RELEASE_NOTES_URL = `${RELEASE.repo}/releases/tag/${RELEASE.version}`;

/** A file in this release: `githubBlob("README.md")`, fragment included if given. */
export const githubBlob = (path) => `${RELEASE.repo}/blob/${RELEASE.version}/${path}`;

/** A directory in this release: `githubTree("examples")`. */
export const githubTree = (path) => `${RELEASE.repo}/tree/${RELEASE.version}/${path}`;
