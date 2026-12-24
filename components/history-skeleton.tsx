import React from 'react'
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton
} from './ui/sidebar'

export function HistorySkeleton() {
  return (
    <SidebarMenu>
      {Array.from({ length: 5 }).map((_, idx) => (
        <SidebarMenuItem key={idx}>
          <SidebarMenuSkeleton showIcon={false} />
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  )
}
