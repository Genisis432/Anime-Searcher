const formElm = document.querySelector("#form-elm");
const displayBox = document.querySelector("#search-results-cont");
const pageControlBox = document.querySelector("#page-controls-cont");
const searchBox = document.querySelector("#media-search");
const minPages = 1;
const pageAmnt = 9;

let curPage = 1;
let curMediaName = "";
let curMediaType = "";
let hasNextPage = false;
let hasSearched = false;

async function getMedia(mediaName, pageAmnt, mediaType, page = curPage) {
  const query = `
    query($page: Int, $perPage: Int, $search: String, $type: MediaType) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          currentPage
          hasNextPage
          perPage
        }
        media(search: $search, type: $type) {
          id
          title {
            romaji
            english
            native
          }
          coverImage {
          large
          medium
          color
          }
          description
          episodes
          averageScore
          studios {
            nodes {
              id
              name
            }
          }
        }
      }
    }
  `;

  const variables = {
    search: mediaName,
    page: page,
    perPage: pageAmnt,
    type: mediaType,
  };

  const url = "https://graphql.anilist.co";

  const options = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: query,
      variables: variables,
    }),
  };

  try {
    const response = await fetch(url, options);
    const data = await response.json();
    console.log(data);
    if (!response.ok || data.errors) {
      throw new Error(
        data.errors?.map((error) => error.message).join("\n") ??
          `HTTP error: ${response.status}`,
      );
    }

    if (!data.data?.Page) {
      throw new Error("Invalid response received from AniList.");
    }

    return {
      media: data.data.Page.media ?? [],
      hasNextPage: data.data.Page.pageInfo.hasNextPage,
    };
  } catch (error) {
    console.error("getMedia error:", error);
    return null;
  }
}

function renderMediaBoxes(media) {
  const cont = document.createElement("div");

  const title = document.createElement("h2");
  title.textContent =
    media.title.english ??
    media.title.romaji ??
    media.title.native ??
    "Unknown";

  const img = document.createElement("img");
  img.setAttribute("alt", "Image not available");
  img.setAttribute("src", `${media.coverImage.large}`);
  img.style.backgroundColor = media.coverImage.color;
  img.loading = "lazy";
  const desc = document.createElement("p");
  desc.classList.add("description");
  desc.innerHTML = media.description ?? "Not available";

  const readMore = document.createElement("button");
  readMore.textContent = "Read more";
  readMore.type = "button";

  readMore.addEventListener("click", () => {
    desc.classList.toggle("expanded");

    readMore.textContent = desc.classList.contains("expanded")
      ? "Read less"
      : "Read more";
  });

  const episodes = document.createElement("div");

  const episodesTitle = document.createElement("h3");
  episodesTitle.textContent = "Episodes";

  const episodesValue = document.createElement("p");
  episodesValue.textContent = media.episodes ?? "Not available";

  episodes.append(episodesTitle, episodesValue);

  const averageScore = document.createElement("p");
  averageScore.textContent = `Average Score: ${
    media.averageScore ?? "Not available"
  }`;

  const studios = document.createElement("ul");

  const studioTitle = document.createElement("h3");
  studioTitle.textContent = "Studios";

  studios.append(studioTitle);

  for (const studio of media.studios?.nodes ?? []) {
    const std = document.createElement("li");
    std.textContent = studio.name;
    studios.append(std);
  }

  cont.append(title, img, desc, readMore, episodes, averageScore, studios);

  return cont;
}

function renderMedia(mediaList) {
  displayBox.replaceChildren();

  if (mediaList.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No results found.";
    displayBox.append(message);
    return;
  }

  for (const media of mediaList) {
    if (!media) {
      continue;
    }

    displayBox.append(renderMediaBoxes(media));
  }
}

async function updateMedia(page = curPage) {
  const mediaData = await getMedia(curMediaName, pageAmnt, curMediaType, page);

  if (mediaData === null) {
    return false;
  }

  curPage = page;
  hasNextPage = mediaData.hasNextPage;

  renderMedia(mediaData.media);
  updatePageControls();

  return true;
}

function updatePageControls() {
  const pageNum = pageControlBox.querySelector("#page-num");
  const leftButton = pageControlBox.querySelector("#page-left");
  const rightButton = pageControlBox.querySelector("#page-right");

  pageNum.value = curPage;

  leftButton.disabled = !hasSearched || curPage <= minPages;
  rightButton.disabled = !hasSearched || !hasNextPage;
}

formElm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const formdata = new FormData(formElm);

  curMediaName = formdata.get("media-search").trim();
  curMediaType = formdata.get("media-type");

  if (!curMediaType || !curMediaName) {
    return;
  }

  hasSearched = false;
  hasNextPage = false;
  curPage = minPages;

  updatePageControls();

  const success = await updateMedia(minPages);

  if (success) {
    hasSearched = true;
    updatePageControls();
  }
});

pageControlBox.addEventListener("click", async (e) => {
  if (e.target === null || !hasSearched) {
    return;
  }

  let nextPage = curPage;

  if (e.target.id === "page-left") {
    if (curPage <= minPages) {
      return;
    }

    nextPage--;
  } else if (e.target.id === "page-right") {
    if (!hasNextPage) {
      return;
    }

    nextPage++;
  } else {
    return;
  }

  pageControlBox.querySelector("#page-left").disabled = true;
  pageControlBox.querySelector("#page-right").disabled = true;

  const success = await updateMedia(nextPage);

  if (!success) {
    updatePageControls();
  }
});

updatePageControls();
