import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <div id="chapter-select" class="chapter-select">
        <h2>Chapter Select</h2>
      </div>

      <div id="current-chat" class="current-chat">
        <h1>Chapter #: Title</h1>
      </div>

      <div id="chat-log" class="chat-log">
        <h2>Chat Log</h2>
      </div>
    </>
  )
}

export default App
