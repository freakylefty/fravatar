(function () {
  "use strict";

  const form = document.getElementById("repository-form");
  const repositoryInput = document.getElementById("repository");
  const tokenInput = document.getElementById("github-token");
  const status = document.getElementById("repo-status");
  const rows = document.getElementById("commit-rows");
  const button = form.querySelector("button");
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });

  function parseRepository(value) {
    const match = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]{1,100})$/.exec(value.trim());
    return match ? { owner: match[1], name: match[2] } : null;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Date unavailable" : dateFormat.format(date);
  }

  function createCommitRow(commit, index, owner, repository) {
    const row = document.createElement("tr");
    const fractalCell = document.createElement("td");
    const fractalPlaceholder = document.createElement("span");
    const commitCell = document.createElement("td");
    const commitLink = document.createElement("a");
    const commitDate = document.createElement("span");
    const authorCell = document.createElement("td");
    const authorName = document.createElement("span");
    const authorId = document.createElement("span");
    const messageCell = document.createElement("td");
    const author = commit.author;
    const paletteSeed = author && author.id !== null && author.id !== undefined
      ? String(author.id)
      : "unknown-author";

    fractalCell.className = "commit-fractal";
    fractalPlaceholder.className = "fractal-placeholder";
    fractalPlaceholder.textContent = "Rendering…";
    fractalCell.appendChild(fractalPlaceholder);

    commitLink.href = "https://github.com/" + encodeURIComponent(owner) + "/" +
      encodeURIComponent(repository) + "/commit/" + encodeURIComponent(commit.sha);
    commitLink.target = "_blank";
    commitLink.rel = "noopener noreferrer";
    commitLink.textContent = commit.sha.slice(0, 7);
    commitDate.className = "commit-date";
    commitDate.textContent = formatDate(commit.commit && commit.commit.author && commit.commit.author.date);
    commitCell.append(commitLink, commitDate);

    authorName.className = "commit-author-name";
    authorName.textContent = author && author.login
      ? author.login
      : (commit.commit && commit.commit.author && commit.commit.author.name) || "Unknown author";
    authorId.className = "commit-author-id";
    authorId.textContent = "GitHub ID: " + paletteSeed;
    authorCell.append(authorName, authorId);

    messageCell.className = "commit-message";
    messageCell.textContent = commit.commit && commit.commit.message
      ? commit.commit.message
      : "(No commit message)";

    row.append(fractalCell, commitCell, authorCell, messageCell);
    return {
      row: row,
      fractalCell: fractalCell,
      fractalPlaceholder: fractalPlaceholder,
      paletteSeed: paletteSeed,
      commitNumber: index + 1
    };
  }

  async function fetchCommits(owner, repository, token) {
    const url = "https://api.github.com/repos/" + encodeURIComponent(owner) + "/" +
      encodeURIComponent(repository) + "/commits?per_page=10";
    const headers = { Accept: "application/vnd.github+json" };
    if (token) {
      headers.Authorization = "Bearer " + token;
    }
    const response = await fetch(url, { headers: headers });

    if (response.status === 404) {
      throw new Error("Repository not found or not public. Check the owner/name and try again.");
    }
    if (response.status === 401) {
      throw new Error("GitHub rejected the token. Check it and try again, or clear the token to use the public API.");
    }
    if (response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")) {
      const retryAfter = response.headers.get("retry-after");
      const resetAt = Number(response.headers.get("x-ratelimit-reset"));
      let resetMessage = " Try again later or provide an optional GitHub token.";
      if (retryAfter && /^\d+$/.test(retryAfter)) {
        resetMessage = " Retry in " + retryAfter + " second(s), or provide an optional GitHub token.";
      } else if (Number.isFinite(resetAt) && resetAt > 0) {
        resetMessage = " The limit resets at " + new Date(resetAt * 1000).toLocaleTimeString() +
          " local time, or provide an optional GitHub token.";
      }
      throw new Error("GitHub API rate limit reached." + resetMessage);
    }
    if (response.status === 403) {
      throw new Error("GitHub denied access. Confirm the repository is public and the token, if provided, is valid.");
    }
    if (!response.ok) {
      throw new Error("GitHub could not load commits (HTTP " + response.status + ").");
    }

    const commits = await response.json();
    if (!Array.isArray(commits)) {
      throw new Error("GitHub returned an unexpected commits response.");
    }
    return commits;
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const repositoryValue = repositoryInput.value.trim();
    const parsedRepository = parseRepository(repositoryValue);
    if (!parsedRepository) {
      status.textContent = "Enter a repository as owner/name, for example microsoft/Analytics-Hub.";
      repositoryInput.focus();
      return;
    }

    button.disabled = true;
    rows.replaceChildren();
    status.textContent = "Loading commits from GitHub…";

    try {
      const commits = await fetchCommits(
        parsedRepository.owner,
        parsedRepository.name,
        tokenInput.value.trim()
      );
      if (commits.length === 0) {
        status.textContent = "This repository has no commits to display.";
        return;
      }

      for (let index = 0; index < commits.length; index += 1) {
        const commit = commits[index];
        if (!commit.sha || !commit.commit) {
          throw new Error("GitHub returned a commit without the required details.");
        }

        const entry = createCommitRow(
          commit,
          index,
          parsedRepository.owner,
          parsedRepository.name
        );
        rows.appendChild(entry.row);
        status.textContent = "Rendering fractal " + entry.commitNumber + " of " + commits.length + "…";
        await new Promise(function (resolve) {
          window.requestAnimationFrame(resolve);
        });

        const fractal = window.MandelbrotGenerator.generateImage(
          commit.sha,
          entry.paletteSeed,
          180,
          110,
          { boringThreshold: 0.25, maxRetries: 1 }
        );
        fractal.setAttribute("role", "img");
        fractal.setAttribute("aria-label", "Mandelbrot fractal for commit " + commit.sha.slice(0, 7));
        entry.fractalCell.replaceChild(fractal, entry.fractalPlaceholder);
      }

      status.textContent = "Loaded " + commits.length + " recent commit(s) from " +
        parsedRepository.owner + "/" + parsedRepository.name + ".";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
