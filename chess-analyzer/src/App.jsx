import { useState, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';

const START = {
  a1:'wR', b1:'wN', c1:'wB', d1:'wQ', e1:'wK', f1:'wB', g1:'wN', h1:'wR',
  a2:'wP', b2:'wP', c2:'wP', d2:'wP', e2:'wP', f2:'wP', g2:'wP', h2:'wP',
  a7:'bP', b7:'bP', c7:'bP', d7:'bP', e7:'bP', f7:'bP', g7:'bP', h7:'bP',
  a8:'bR', b8:'bN', c8:'bB', d8:'bQ', e8:'bK', f8:'bB', g8:'bN', h8:'bR'
};

const FILES = ['a','b','c','d','e','f','g','h'];
const RANKS = [8,7,6,5,4,3,2,1];

const pieceUrl = (piece) =>
  `https://chessboardjs.com/img/chesspieces/wikipedia/${piece}.png`;

export default function App() {
  const [position, setPosition] = useState(START);
  const [playerSide, setPlayerSide] = useState('w');
  const [flipped, setFlipped] = useState(false);
  const [status, setStatus] = useState('Drag pieces freely to set up the position');
  const [suggestion, setSuggestion] = useState(null);
  const [dragged, setDragged] = useState(null);
  const stockfishRef = useRef(null);

  useEffect(() => {
    const sf = new Worker('/stockfish.js');
    sf.onmessage = (e) => {
      if (typeof e.data === 'string' && e.data.startsWith('bestmove')) {
        const uci = e.data.split(' ')[1];
        if (uci && uci !== '(none)') {
          setSuggestion({ from: uci.slice(0,2), to: uci.slice(2,4) });
          setStatus('RED = piece to move | YELLOW = destination');
        } else {
          setStatus('No moves found');
        }
      }
    };
    sf.postMessage('uci');
    stockfishRef.current = sf;
    return () => sf.terminate();
  }, []);

  const onDragStart = (square, piece) => {
    setDragged({ square, piece });
  };

  const onDrop = (target) => {
    if (!dragged) return;
    const newPos = { ...position };
    delete newPos[dragged.square];
    newPos[target] = dragged.piece;
    setPosition(newPos);
    setDragged(null);
    setSuggestion(null);
    setStatus('Position updated');
  };

  const positionToFen = () => {
    const game = new Chess();
    game.clear();
    Object.entries(position).forEach(([sq, p]) => {
      game.put({ type: p[1].toLowerCase(), color: p[0] }, sq);
    });
    return game.fen().split(' ')[0] + ` ${playerSide} - - 0 1`;
  };

  const analyze = () => {
    if (!stockfishRef.current) return;
    setStatus('Thinking...');
    stockfishRef.current.postMessage(`position fen ${positionToFen()}`);
    stockfishRef.current.postMessage('go depth 16');
  };

  const applyMove = () => {
    if (!suggestion) return;
    const newPos = { ...position };
    const piece = newPos[suggestion.from];
    if (piece) {
      delete newPos[suggestion.from];
      newPos[suggestion.to] = piece;
      setPosition(newPos);
    }
    setSuggestion(null);
    setStatus('Move applied');
  };

  const resetBoard = () => {
    setPosition(START);
    setSuggestion(null);
    setStatus('Starting position');
  };

  const clearBoard = () => {
    setPosition({});
    setSuggestion(null);
    setStatus('Board cleared');
  };

  const handleSideChange = (side) => {
    setPlayerSide(side);
    setFlipped(side === 'b');
  };

  const getSquares = () => {
    const ranks = flipped ? [...RANKS].reverse() : RANKS;
    const files = flipped ? [...FILES].reverse() : FILES;
    return ranks.flatMap(rank =>
      files.map(file => ({
        square: file + rank,
        isLight: (FILES.indexOf(file) + rank) % 2 !== 0
      }))
    );
  };

  return (
    <div style={styles.page}>
      <h1>Chess Position Analyzer</h1>
      <p>Drag pieces freely • AI highlights the best move</p>

      <div style={styles.board}>
        {getSquares().map(({ square, isLight }) => {
          const piece = position[square];
          const isFrom = suggestion?.from === square;
          const isTo = suggestion?.to === square;

          return (
            <div
              key={square}
              style={{
                ...styles.square,
                background: isFrom
                  ? 'rgba(255,0,0,0.75)'
                  : isTo
                  ? 'rgba(255,255,0,0.85)'
                  : isLight
                  ? '#f0d9b5'
                  : '#b58863'
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(square)}
            >
              {piece && (
                <img
                  src={pieceUrl(piece)}
                  alt={piece}
                  draggable
                  onDragStart={() => onDragStart(square, piece)}
                  style={styles.piece}
                />
              )}
            </div>
          );
        })}
      </div>

      <div style={styles.controls}>
        <label style={{ fontWeight: 'bold' }}>I am playing as:</label>
        <select value={playerSide} onChange={(e) => handleSideChange(e.target.value)} style={styles.select}>
          <option value="w">White</option>
          <option value="b">Black</option>
        </select>
        <button onClick={resetBoard} style={styles.btn}>Starting Position</button>
        <button onClick={clearBoard} style={styles.btn}>Clear Board</button>
      </div>

      <div style={styles.controls}>
        <button onClick={analyze} style={{ ...styles.btn, background: '#c0392b', fontWeight: 'bold' }}>
          Get Best Move
        </button>
        <button onClick={applyMove} style={styles.btn} disabled={!suggestion}>
          Apply Suggested Move
        </button>
      </div>

      <div style={styles.status}>
        {suggestion && (
          <div style={styles.suggestion}>
            RED square = piece to move<br />
            YELLOW square = destination
          </div>
        )}
        <div>{status}</div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    minHeight: '100vh', background: '#111', color: '#eee',
    padding: '30px', fontFamily: 'system-ui, sans-serif'
  },
  board: {
    display: 'grid',
    gridTemplateColumns: 'repeat(8, 70px)',
    gridTemplateRows: 'repeat(8, 70px)',
    border: '4px solid #333',
    margin: '20px 0',
    userSelect: 'none'
  },
  square: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  piece: {
    width: '60px',
    height: '60px',
    cursor: 'grab',
    pointerEvents: 'auto'
  },
  controls: {
    display: 'flex', gap: '10px', margin: '10px', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center'
  },
  btn: {
    padding: '10px 16px', background: '#333', color: 'white',
    border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '15px'
  },
  select: {
    padding: '10px', borderRadius: '6px', background: '#333', color: 'white', border: 'none'
  },
  status: {
    background: '#222', padding: '16px 30px', borderRadius: '12px',
    marginTop: '15px', textAlign: 'center', minWidth: '420px', fontSize: '18px'
  },
  suggestion: {
    background: '#ff3333', color: 'white', borderRadius: '8px',
    padding: '12px', marginBottom: '10px', fontWeight: 'bold'
  }
};