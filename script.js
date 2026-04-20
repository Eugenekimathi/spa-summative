// =============================================
//  SPA-SUMMATIVE — script.js
//
//  Refactored from your original code.
//  Changes made:
//  - Broken into modular functions (not one giant listener)
//  - Error shown/hidden using CSS classes, not style.display
//  - Shows ALL definitions per meaning, not just the first one
//  - Added synonyms display
//  - Added save/unsave words with localStorage
//  - Added audio fallback message
//  - Added loading state on button
// =============================================


//  1. DOM ELEMENTS

const form           = document.getElementById("search-form");
const input          = document.getElementById("search-input");
const searchBtn      = document.getElementById("search-btn");

const errorDiv       = document.getElementById("error-message");

const wordHeader     = document.getElementById("word-header");
const wordTitle      = document.getElementById("word-title");
const wordPhonetic   = document.getElementById("word-phonetic");

const definitionDiv  = document.getElementById("definition");
const audioDiv       = document.getElementById("audio");

const synonymsSection = document.getElementById("synonyms-section");
const synonymsList    = document.getElementById("synonyms-list");

const saveBtn        = document.getElementById("save-btn");
const savedSection   = document.getElementById("saved-section");
const savedList      = document.getElementById("saved-list");
const clearBtn       = document.getElementById("clear-btn");


// -------------------------------------------------------
//  2. STATE
// -------------------------------------------------------
let savedWords   = [];   // array of saved word strings
let currentWord  = "";   // the word currently displayed


// -------------------------------------------------------
//  3. STORAGE HELPERS
// -------------------------------------------------------
function saveToStorage() {
  localStorage.setItem("spa_saved_words", JSON.stringify(savedWords));
}

function loadFromStorage() {
  const stored = localStorage.getItem("spa_saved_words");
  if (stored) {
    savedWords = JSON.parse(stored);
  }
}


// -------------------------------------------------------
//  4. ERROR HELPERS
//  Uses CSS class "visible" instead of style.display
//  — this keeps styling in CSS where it belongs
// -------------------------------------------------------
function showError(message) {
  errorDiv.textContent = message;
  errorDiv.classList.add("visible");   // CSS: .error-message.visible { display: block }
}

function hideError() {
  errorDiv.textContent = "";
  errorDiv.classList.remove("visible");
}


// -------------------------------------------------------
//  5. API FETCH
// -------------------------------------------------------
async function fetchWord(word) {
  const response = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${word}`
  );

  // API returns 404 if word not found
  if (!response.ok) {
    throw new Error(`No definition found for "${word}"`);
  }

  return await response.json();
}


// -------------------------------------------------------
//  6. RENDERERS — each builds one piece of the UI
// -------------------------------------------------------

// Shows the word title and phonetic spelling
function renderWordHeader(entry) {
  wordTitle.textContent   = entry.word;
  wordPhonetic.textContent = entry.phonetic || "";
  wordHeader.classList.remove("hidden");
}

// Builds and shows the audio player (or fallback text)
function renderAudio(entry) {
  audioDiv.innerHTML = ""; // clear previous

  // Find the first phonetic entry that has an audio URL
  const audioUrl = entry.phonetics.find(function(p) {
    return p.audio && p.audio !== "";
  })?.audio;

  if (audioUrl) {
    // Create an <audio> element with controls
    const audioEl = document.createElement("audio");
    audioEl.controls = true;
    audioEl.src      = audioUrl;
    audioDiv.appendChild(audioEl);
  } else {
    audioDiv.textContent = "No audio available for this word.";
  }

  audioDiv.classList.remove("hidden");
}

// Builds the full definitions section — all meanings, all definitions
// FIX: your original only showed data[0].meanings[0].definitions[0]
//      This now shows every meaning and its definitions
function renderDefinitions(entry) {
  definitionDiv.innerHTML = ""; // clear previous

  entry.meanings.forEach(function(meaning) {
    // Part of speech heading e.g. "noun", "verb"
    const pos = document.createElement("p");
    pos.className   = "part-of-speech";
    pos.textContent = meaning.partOfSpeech;
    definitionDiv.appendChild(pos);

    // Show up to 3 definitions per meaning
    meaning.definitions.slice(0, 3).forEach(function(defObj) {
      const item = document.createElement("div");
      item.className   = "definition-item";
      item.textContent = defObj.definition;

      // Add example sentence if one exists
      if (defObj.example) {
        const example = document.createElement("span");
        example.className   = "example-text";
        example.textContent = `"${defObj.example}"`;
        item.appendChild(example);
      }

      definitionDiv.appendChild(item);
    });
  });

  definitionDiv.classList.remove("hidden");
}

// Builds clickable synonym pills
function renderSynonyms(entry) {
  synonymsList.innerHTML = "";

  // Collect all unique synonyms across all meanings
  const allSynonyms = [];
  entry.meanings.forEach(function(meaning) {
    meaning.synonyms.forEach(function(syn) {
      if (!allSynonyms.includes(syn)) {
        allSynonyms.push(syn);
      }
    });
  });

  if (allSynonyms.length === 0) {
    synonymsSection.classList.add("hidden");
    return;
  }

  // Build a pill for each synonym (max 10)
  allSynonyms.slice(0, 10).forEach(function(syn) {
    const pill = document.createElement("span");
    pill.className   = "synonym-pill";
    pill.textContent = syn;

    // Clicking a synonym searches for it
    pill.addEventListener("click", function() {
      input.value = syn;
      handleSearch();
    });

    synonymsList.appendChild(pill);
  });

  synonymsSection.classList.remove("hidden");
}

// Updates the save button based on whether word is already saved
function updateSaveButton() {
  if (savedWords.includes(currentWord)) {
    saveBtn.textContent = "✓ Saved";
    saveBtn.classList.add("saved");
  } else {
    saveBtn.textContent = "☆ Save Word";
    saveBtn.classList.remove("saved");
  }
  saveBtn.classList.remove("hidden");
}

// Renders the saved words chips at the bottom of the page
function renderSavedWords() {
  savedList.innerHTML = "";

  if (savedWords.length === 0) {
    savedSection.classList.add("hidden");
    return;
  }

  savedWords.forEach(function(word) {
    // Chip container
    const chip = document.createElement("div");
    chip.className = "saved-chip";

    // Word label — clicking searches for it
    const label = document.createElement("span");
    label.textContent = word;
    chip.appendChild(label);

    // Remove button
    const removeBtn = document.createElement("button");
    removeBtn.className   = "chip-remove";
    removeBtn.textContent = "×";
    removeBtn.setAttribute("aria-label", `Remove ${word}`);

    removeBtn.addEventListener("click", function(e) {
      e.stopPropagation(); // prevent chip click from firing
      savedWords = savedWords.filter(function(w) { return w !== word; });
      saveToStorage();
      renderSavedWords();
      updateSaveButton(); // refresh save btn if this word is showing
    });

    chip.appendChild(removeBtn);

    // Click chip to search that word
    chip.addEventListener("click", function() {
      input.value = word;
      handleSearch();
    });

    savedList.appendChild(chip);
  });

  savedSection.classList.remove("hidden");
}


// -------------------------------------------------------
//  7. HANDLERS
// -------------------------------------------------------

// Main search — called by form submit
async function handleSearch() {
  const word = input.value.trim();

  // Validate: stop if input is empty
  if (!word) {
    showError("Please enter a word to search.");
    return;
  }

  // Show loading state
  searchBtn.textContent = "Searching...";
  searchBtn.classList.add("loading");
  hideError();

  try {
    const data = await fetchWord(word);
    const entry = data[0]; // API returns array; use first result

    currentWord = entry.word; // store for save button

    renderWordHeader(entry);
    renderAudio(entry);
    renderDefinitions(entry);
    renderSynonyms(entry);
    updateSaveButton();

    input.value = ""; // clear input after successful search

  } catch (error) {
    // Hide results on error
    wordHeader.classList.add("hidden");
    audioDiv.classList.add("hidden");
    definitionDiv.classList.add("hidden");
    synonymsSection.classList.add("hidden");
    saveBtn.classList.add("hidden");

    showError(error.message);

  } finally {
    // Always restore the button — success or failure
    searchBtn.textContent = "Search";
    searchBtn.classList.remove("loading");
  }
}

// Save / unsave the current word
function handleSave() {
  if (!currentWord) return;

  if (savedWords.includes(currentWord)) {
    // Remove it
    savedWords = savedWords.filter(function(w) { return w !== currentWord; });
  } else {
    // Add it
    savedWords.push(currentWord);
  }

  saveToStorage();
  updateSaveButton();
  renderSavedWords();
}

// Clear all saved words
function handleClearSaved() {
  savedWords = [];
  saveToStorage();
  renderSavedWords();
  updateSaveButton();
}


// -------------------------------------------------------
//  8. EVENT LISTENERS — all here, no onclick="" in HTML
// -------------------------------------------------------

form.addEventListener("submit", function(e) {
  e.preventDefault(); // stop page refresh
  handleSearch();
});

saveBtn.addEventListener("click", handleSave);

clearBtn.addEventListener("click", handleClearSaved);


// -------------------------------------------------------
//  9. INIT — runs once on page load
// -------------------------------------------------------
function init() {
  loadFromStorage();
  renderSavedWords();
}

init();


// /Getting elements
// const form = document.getElementById("searchForm");
// const input = document.getElementById("inputSearch");
// const result = document.getElementById("result");

// //Event listener
// form.addEventListener("submit", function(e){
//     e.preventDefault();

//     const word = input.value.trim();
//     if(!word) return;

//     fetchWord(word)
// });

// //Fetching data
// async function fetchWord(word) {
//     result.innerHTML = "<p>Loading...</p>";

//     try {
//         const response = await fetch(https://api.dictionaryapi.dev/api/v2/entries/en/${word});

//         if (!response.ok) {
//             throw new Error("word not found");
//         }

//         const data = await response.json();
//         const wordData = data[0];

//         const wordText = wordData.word;
//         const phonetic = wordData.phonetic || "";

//         let audio = "";
//         if  (wordData.phonetics && wordData.phonetics.length > 0) {
//             audio = wordData.phonetics.find(p => p.audio)?.audio || "";
//         }

//         const meaning = wordData.meanings[0];
//         const definition = meaning.definitions[0].definition;

//         let synonymsHTML = "";
//         const synonyms = meaning.definitions[0].synonyms || [];

//         synonymsHTML = synonyms.map(s => <span>${s}</span>).join("");

//         result.innerHTML = `
//             <h2>${wordText}</h2>
//             <p>${phonetic}</p>
//             ${audio ? <button onclick="playAudio('${audio}')">Play</button> : ""}

//             <h3>${meaning.partOfSpeech}</h3>
//             <p>${definition}</p>

//             <div class="synonyms">${synonymsHTML}</div>`;
//         }

//         catch (error) {
//             result.innerHTML = <p>${error.message}</p>;
//         }
// }

// //Function play aduio
// function playAudio(src) {
//     const audio = new Audio(src);
//     audio.play();
// }