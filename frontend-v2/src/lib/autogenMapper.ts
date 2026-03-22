import { type AgentNode } from '../store/chatStore'

/**
 * Extracts visual nodes from an AutoGen Studio ComponentModel (JSON)
 */
export function mapComponentToNodes(
  component: any,
  parentId?: string,
  depth = 0
): AgentNode[] {
  if (!component || typeof component !== 'object') return []

  const nodes: AgentNode[] = []
  const currentId = `node-${component.component_type || 'unknown'}-${Math.random().toString(36).substr(2, 6)}`

  // 1. Map the core component itself
  let nodeType = 'COMPONENT'
  let label = component.label || component.config?.name || 'Unnamed'
  const fields: Record<string, string> = {}

  if (component.provider?.includes('agents')) nodeType = 'AGENT'
  else if (component.provider?.includes('teams')) nodeType = 'TEAM'
  else if (component.provider?.includes('models')) nodeType = 'MODEL'
  else if (component.provider?.includes('tools')) nodeType = 'TOOL'

  if (component.config?.description) {
    fields.Task = component.config.description.length > 30 
      ? component.config.description.substring(0, 27) + '...'
      : component.config.description
  }
  if (component.config?.model) {
    fields.Model = component.config.model
  }
  if (component.provider) {
    fields.Class = component.provider.split('.').pop() || ''
  }

  nodes.push({
    id: currentId,
    type: nodeType as any,
    label,
    fields,
  })

  // 2. Recursively map nested children (like agents in a team, or tools in an agent)
  if (component.config) {
    // Team participants
    if (Array.isArray(component.config.participants)) {
      component.config.participants.forEach((child: any) => {
        nodes.push(...mapComponentToNodes(child, currentId, depth + 1))
      })
    }
    // Agent tools
    if (Array.isArray(component.config.tools)) {
      component.config.tools.forEach((child: any) => {
        nodes.push(...mapComponentToNodes(child, currentId, depth + 1))
      })
    }
    // Agent model_client
    if (component.config.model_client && typeof component.config.model_client === 'object') {
      nodes.push(...mapComponentToNodes(component.config.model_client, currentId, depth + 1))
    }
  }

  return nodes
}
