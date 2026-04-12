"use client";

import Image from "next/image";
import { Goudy_Bookletter_1911, Inter } from "next/font/google";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const inter = Inter({ subsets: ["latin"], weight: ["300", "400", "500", "600"] });
const goudy = Goudy_Bookletter_1911({ subsets: ["latin"], weight: "400" });

function getWordCells(puzzle, row, col, direction) {
  if (!puzzle || row < 0 || col < 0) return null;
  const R = puzzle.grid.length;
  const C = puzzle.grid[0].length;
  const pts = [];
  if (direction === "across") {
    let c = col;
    while (c > 0 && puzzle.grid[row][c - 1] !== "#") c--;
    while (c < C && puzzle.grid[row][c] !== "#") {
      pts.push([row, c]);
      c++;
    }
  } else {
    let r = row;
    while (r > 0 && puzzle.grid[r - 1][col] !== "#") r--;
    while (r < R && puzzle.grid[r][col] !== "#") {
      pts.push([r, col]);
      r++;
    }
  }
  return pts.length >= 2 ? pts : null;
}

/**
 * After any grid update, scan all clue entries for fully correct words with explanations.
 */
function checkAllWords(puzzle, userGrid, explanations, shownSet, setExplanationPanel) {
  if (!puzzle?.clues || !explanations || typeof explanations !== "object") return;

  let newest = null;
  const scan = (items, direction) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      const pts = getWordCells(puzzle, item.row, item.col, direction);
      if (!pts?.length) continue;
      const wordString = pts.map(([r, c]) => puzzle.grid[r][c]).join("");
      const allMatch = pts.every(([r, c]) => userGrid[r]?.[c] === puzzle.grid[r][c]);
      if (!allMatch) continue;
      if (!Object.prototype.hasOwnProperty.call(explanations, wordString)) continue;
      const body = explanations[wordString];
      if (body == null || body === "") continue;
      if (shownSet.has(wordString)) continue;
      shownSet.add(wordString);
      newest = { word: wordString, body };
    }
  };

  scan(puzzle.clues.across, "across");
  scan(puzzle.clues.down, "down");
  if (newest) setExplanationPanel(newest);
}

export default function Home() {
  const [puzzle, setPuzzle] = useState(null);
  const [userGrid, setUserGrid] = useState([]);
  const [active, setActive] = useState({ row: -1, col: -1 });
  const [dir, setDir] = useState("across");
  const [msg, setMsg] = useState("");
  const [shareMsg, setShareMsg] = useState("");
  const [showWin, setShowWin] = useState(false);
  const [checks, setChecks] = useState({});
  const [blurbHeight, setBlurbHeight] = useState(0);
  const [explanationPanel, setExplanationPanel] = useState(null);

  const blurbRef = useRef(null);
  const hiddenInputRef = useRef(null);
  const puzzleRef = useRef(null);
  const activeRef = useRef(active);
  const dirRef = useRef(dir);
  const userGridRef = useRef(userGrid);
  const shownWordKeysRef = useRef(new Set());

  puzzleRef.current = puzzle;
  activeRef.current = active;
  dirRef.current = dir;
  userGridRef.current = userGrid;

  const focusHiddenInput = useCallback(() => {
    window.setTimeout(() => {
      const input = hiddenInputRef.current;
      if (input) input.focus();
    }, 50);
  }, []);

  const writeToGrid = useCallback((letter) => {
    const p = puzzleRef.current;
    if (!p) return;
    const { row: aR, col: aC } = activeRef.current;
    if (aR < 0 || aC < 0) return;
    const d = dirRef.current;
    const rows = p.grid.length;
    const cols = p.grid[0].length;
    const ch = typeof letter === "string" ? letter.toUpperCase() : "";
    if (ch.length !== 1 || ch < "A" || ch > "Z") return;

    setUserGrid((prev) => {
      const next = prev.map((row) => [...row]);
      next[aR][aC] = ch;
      return next;
    });
    setChecks((prev) => ({ ...prev, [`${aR}-${aC}`]: undefined }));

    setActive(() => {
      if (d === "across" && aC + 1 < cols && p.grid[aR][aC + 1] !== "#") {
        return { row: aR, col: aC + 1 };
      }
      if (d === "down" && aR + 1 < rows && p.grid[aR + 1][aC] !== "#") {
        return { row: aR + 1, col: aC };
      }
      return { row: aR, col: aC };
    });
  }, []);

  const applyBackspace = useCallback(() => {
    const p = puzzleRef.current;
    if (!p) return;
    const { row: aR, col: aC } = activeRef.current;
    if (aR < 0 || aC < 0) return;
    const d = dirRef.current;
    const ug = userGridRef.current;

    if (ug[aR]?.[aC]) {
      setUserGrid((prev) => {
        const next = prev.map((row) => [...row]);
        next[aR][aC] = "";
        return next;
      });
      return;
    }

    let pr = aR;
    let pc = aC;
    if (d === "across" && aC - 1 >= 0 && p.grid[aR][aC - 1] !== "#") {
      pc = aC - 1;
    } else if (d === "down" && aR - 1 >= 0 && p.grid[aR - 1][aC] !== "#") {
      pr = aR - 1;
    } else {
      return;
    }

    setActive({ row: pr, col: pc });
    setUserGrid((prev) => {
      const next = prev.map((row) => [...row]);
      next[pr][pc] = "";
      return next;
    });
  }, []);

  const handlePhysicalKeyDown = useCallback(
    (e) => {
      const p = puzzleRef.current;
      if (!p) return;
      const { row: aR, col: aC } = activeRef.current;
      if (aR < 0 || aC < 0) return;

      const rows = p.grid.length;
      const cols = p.grid[0].length;

      const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;

      if (key.length === 1 && key >= "A" && key <= "Z") {
        writeToGrid(key);
        e.preventDefault();
        return;
      }

      if (e.key === "Backspace") {
        applyBackspace();
        e.preventDefault();
        return;
      }

      if (e.key === "Tab") {
        setDir((prev) => (prev === "across" ? "down" : "across"));
        e.preventDefault();
        return;
      }

      if (e.key === "ArrowRight") {
        setDir("across");
        setActive((prev) =>
          prev.col + 1 < cols && p.grid[prev.row][prev.col + 1] !== "#"
            ? { row: prev.row, col: prev.col + 1 }
            : prev
        );
        e.preventDefault();
        return;
      }
      if (e.key === "ArrowLeft") {
        setDir("across");
        setActive((prev) =>
          prev.col - 1 >= 0 && p.grid[prev.row][prev.col - 1] !== "#"
            ? { row: prev.row, col: prev.col - 1 }
            : prev
        );
        e.preventDefault();
        return;
      }
      if (e.key === "ArrowDown") {
        setDir("down");
        setActive((prev) =>
          prev.row + 1 < rows && p.grid[prev.row + 1][prev.col] !== "#"
            ? { row: prev.row + 1, col: prev.col }
            : prev
        );
        e.preventDefault();
        return;
      }
      if (e.key === "ArrowUp") {
        setDir("down");
        setActive((prev) =>
          prev.row - 1 >= 0 && p.grid[prev.row - 1][prev.col] !== "#"
            ? { row: prev.row - 1, col: prev.col }
            : prev
        );
        e.preventDefault();
      }
    },
    [writeToGrid, applyBackspace]
  );

  const handleSoftKeyboardInput = useCallback(
    (e) => {
      const raw = e.currentTarget.value;
      const char = raw.slice(-1).toUpperCase();
      if (char.length === 1 && char >= "A" && char <= "Z") {
        writeToGrid(char);
      }
      e.currentTarget.value = "";
    },
    [writeToGrid]
  );

  useEffect(() => {
    fetch("/puzzle.json")
      .then((res) => res.json())
      .then((data) => {
        console.log("puzzle.explanations (full object):", data.explanations);
        setPuzzle(data);
        setUserGrid(data.grid.map((row) => row.map(() => "")));
      });
  }, []);

  useEffect(() => {
    if (!puzzle || !userGrid.length) return;
    const exps = puzzle.explanations;
    checkAllWords(puzzle, userGrid, exps || {}, shownWordKeysRef.current, setExplanationPanel);
  }, [userGrid, puzzle]);

  const R = puzzle?.grid?.length ?? 0;
  const C = puzzle?.grid?.[0]?.length ?? 0;

  const getWord = (row, col, direction) => getWordCells(puzzle, row, col, direction);

  const activeWord = useMemo(() => getWord(active.row, active.col, dir), [active, dir, puzzle, R, C]);

  const activeNum = useMemo(() => {
    if (!puzzle || !activeWord?.length) return null;
    const [r, c] = activeWord[0];
    return puzzle.numbers[r][c];
  }, [activeWord, puzzle]);

  useEffect(() => {
    const updateBlurbHeight = () => {
      if (!blurbRef.current) return;
      setBlurbHeight(blurbRef.current.offsetHeight);
    };
    updateBlurbHeight();
    window.addEventListener("resize", updateBlurbHeight);
    return () => window.removeEventListener("resize", updateBlurbHeight);
  }, [puzzle?.blurb]);

  if (!puzzle) return null;

  const clickCell = (r, c) => {
    if (active.row === r && active.col === c) {
      setDir((prev) => (prev === "across" ? "down" : "across"));
    }
    setActive({ row: r, col: c });
    focusHiddenInput();
  };

  const clearGrid = () => {
    setUserGrid(puzzle.grid.map((row) => row.map(() => "")));
    setChecks({});
    setMsg("");
    setShowWin(false);
    setExplanationPanel(null);
    shownWordKeysRef.current = new Set();
  };

  const revealWord = () => {
    const word = getWord(active.row, active.col, dir);
    if (!word) return;
    setUserGrid((prev) => {
      const next = prev.map((r) => [...r]);
      word.forEach(([r, c]) => {
        next[r][c] = puzzle.grid[r][c];
      });
      return next;
    });
  };

  const checkAll = () => {
    let ok = 0;
    let total = 0;
    const nextChecks = {};
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        if (puzzle.grid[r][c] === "#") continue;
        total++;
        if (userGrid[r][c] === puzzle.grid[r][c]) {
          nextChecks[`${r}-${c}`] = "correct";
          ok++;
        } else if (userGrid[r][c]) {
          nextChecks[`${r}-${c}`] = "wrong";
        }
      }
    }
    setChecks(nextChecks);
    if (ok === total) {
      setShowWin(true);
      setMsg("");
    } else {
      setShowWin(false);
      setMsg(`${ok} of ${total} correct — keep going!`);
    }
  };

  const shareLink = async () => {
    const url = window.location.href || "https://crosscultural.io/week/01";
    if (!navigator.clipboard) return;
    await navigator.clipboard.writeText(url);
    setShareMsg("link copied!");
    setTimeout(() => setShareMsg(""), 2500);
  };

  return (
    <div className={`${inter.className} page`}>
      <input
        ref={hiddenInputRef}
        className="grid-keyboard-input"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        tabIndex={-1}
        onKeyDown={handlePhysicalKeyDown}
        onInput={handleSoftKeyboardInput}
      />

      <nav className="nav">
        <div className="logo-wrap">
          <Image className="logo-img" src="/logo.png" alt="Cross-Cultural logo" width={280} height={72} />
        </div>
        <div className="nav-right">New puzzle every Sunday</div>
      </nav>

      <div className="hero">
        <div className="hero-text">
          <div className="hero-eyebrow">{puzzle.edition || "Edition I"}</div>
          <div className={`${goudy.className} hero-title`}>South India</div>
          <div className="pill">mini-crossword</div>
          <div className="hero-blurb-row">
            <div ref={blurbRef} className="hero-blurb">
              {puzzle.blurb}
            </div>
            {puzzle.illustrationSrc ? (
              <div className="hero-illus">
                <img
                  className="hero-illus-img"
                  src={`/${puzzle.illustrationSrc}`}
                  alt="Weekly illustration"
                  style={blurbHeight ? { height: `${blurbHeight}px`, width: "auto" } : undefined}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <hr className="section-rule" />

      <div className="puzzle-card">
        <div className="dir-label">— {dir} —</div>
        {explanationPanel ? (
          <div className="word-explanation-panel">
            <div className="word-explanation-heading">{explanationPanel.word}</div>
            <div className="word-explanation-body">{explanationPanel.body}</div>
          </div>
        ) : null}
        <div className="grid-outer">
          <div className="grid-canvas" style={{ ["--cols"]: C, ["--rows"]: R }}>
            {puzzle.grid.map((row, r) =>
              row.map((cell, c) => {
                if (cell === "#") return null;
                const inWord = activeWord?.some(([wr, wc]) => wr === r && wc === c);
                const isActive = active.row === r && active.col === c;
                const checkState = checks[`${r}-${c}`];
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`cell ${inWord ? "word-hl" : ""} ${isActive ? "active" : ""} ${checkState || ""}`}
                    style={{ ["--cell-col"]: c, ["--cell-row"]: r }}
                    onClick={() => clickCell(r, c)}
                  >
                    {puzzle.numbers[r][c] > 0 && <span className="cnum">{puzzle.numbers[r][c]}</span>}
                    <span className="cltr">{userGrid[r]?.[c] ?? ""}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="mobile-backspace-wrap">
          <button
            type="button"
            className="btn mobile-backspace-btn"
            onClick={() => {
              applyBackspace();
              focusHiddenInput();
            }}
          >
            backspace
          </button>
        </div>

        <div className="card-divider"></div>
        <div className="clues-grid">
          <div>
            <div className="clues-head">Across</div>
            <div>
              {puzzle.clues.across.map((item) => (
                <div
                  key={`across-${item.num}`}
                  className={`clue-row ${dir === "across" && activeNum === item.num ? "active" : ""}`}
                  onClick={() => {
                    setDir("across");
                    setActive({ row: item.row, col: item.col });
                    focusHiddenInput();
                  }}
                >
                  <span className="cn">{item.num}</span>
                  <span className="ct">{item.clue}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="clues-head">Down</div>
            <div>
              {puzzle.clues.down.map((item) => (
                <div
                  key={`down-${item.num}`}
                  className={`clue-row ${dir === "down" && activeNum === item.num ? "active" : ""}`}
                  onClick={() => {
                    setDir("down");
                    setActive({ row: item.row, col: item.col });
                    focusHiddenInput();
                  }}
                >
                  <span className="cn">{item.num}</span>
                  <span className="ct">{item.clue}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="controls">
          <button className="btn" onClick={clearGrid}>
            clear
          </button>
          <button className="btn" onClick={revealWord}>
            reveal word
          </button>
          <button className="btn primary" onClick={checkAll}>
            check answers
          </button>
        </div>
        <div className="msg">{msg}</div>
        <div className={`win-box ${showWin ? "show" : ""}`}>
          <div className="win-title">You got it!</div>
          <div className="win-sub">A new puzzle drops next Sunday. Share this one with a friend.</div>
          <button className="share-btn" onClick={shareLink}>
            share puzzle
          </button>
          <div className="share-copied">{shareMsg}</div>
        </div>
      </div>

      <hr className="section-rule" />
      <footer className="footer">
        <div className="footer-left">Cross-Cultural · 2026</div>
        <div className="footer-right">
          Built by{" "}
          <a href="https://www.linkedin.com/in/aakanksha-ghanwar/" target="_blank" rel="noreferrer">
            Aakanksha
          </a>
        </div>
      </footer>
    </div>
  );
}
