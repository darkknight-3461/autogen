import { useEffect, useRef } from 'react'
import { useChatStore } from '../store/chatStore'
import { restApi } from '../api/rest'
import { formatTime } from '../lib/utils'

export function useAgentSocket() {
  const wsRef = useRef<WebSocket | null>(null)
  const { session, team, addMessage, setStreaming, runId } = useChatStore()

  // Clean up socket on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [])

  const sendMessage = async (taskString: string) => {
    if (!session || !team) {
      console.warn('Session or Team not initialized')
      return
    }

    try {
      setStreaming(true)

      // 1. Add user prompt to terminal immediately
      addMessage({
        role: 'user',
        content: taskString,
      })

      // 2. Create a Run for the current Session
      const newRunId = await restApi.createRun(session.id)
      if (!newRunId) throw new Error('Failed to create run')

      // 3. Connect WebSocket for the Run
      // Assuming Vite proxy translates /api to backend, we build the ws URL:
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${protocol}//${window.location.host}/api/ws/runs/${newRunId}`
      
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        // Send start command containing the task and team configuration.
        // The backend `runs.py`/`ws.py` expects this JSON structure.
        ws.send(
          JSON.stringify({
            type: 'start',
            task: taskString,
            team_config: team.component,
          })
        )
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)

          // ─ Parse Backend Stream Events ───────────────────────────
          if (data.type === 'message') {
            const inner = data.data
            
            // Handle LLM intermediate thoughts / tokens
            if (inner.source === 'llm_call_event' || inner.message_type === 'text') {
              // We aggregate these into an 'engine' message to fit the Kinetic Terminal style
              addMessage({
                role: 'engine',
                content: typeof inner.content === 'string' ? inner.content : JSON.stringify(inner.content),
                highlights: [inner.source, 'Agent'],
              })
            } 
            // Handle Tool Execution logs
            else if (inner.type === 'ToolCall') {
              addMessage({
                role: 'sync',
                content: `[Tool Execution] Calling ${inner.name}...`,
              })
            }
          }
          
          if (data.type === 'completion' || data.type === 'error') {
            ws.close()
            setStreaming(false)
          }
        } catch (e) {
          console.error('Error parsing WS message:', e)
        }
      }

      ws.onclose = () => {
        setStreaming(false)
        wsRef.current = null
      }

      ws.onerror = (err) => {
        console.error('WebSocket Error:', err)
        setStreaming(false)
        ws.close()
      }

    } catch (err) {
      console.error('Failed to execute agent workflow:', err)
      setStreaming(false)
      addMessage({
        role: 'system',
        content: `Error executing workflow: ${err instanceof Error ? err.message : String(err)}`,
      })
    }
  }

  // Graceful stop
  const stopRun = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop', reason: 'User halted execution.' }))
      wsRef.current.close()
    }
    setStreaming(false)
  }

  return { sendMessage, stopRun }
}
