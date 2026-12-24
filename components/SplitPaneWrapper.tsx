"use client"

import React from 'react'
import SplitPane from "react-split-pane";

function SplitPaneWrapper({
  leftPane, rightPane
}: { leftPane: JSX.Element; rightPane: JSX.Element }) {
  return (
    <div className=''>
        {/* @ts-ignore */}
        <SplitPane
          split="vertical"
          minSize={700}
          maxSize={-750}
          defaultSize={"55%"}
          paneStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          resizerStyle={{ backgroundColor: '#b0b0b0', width: '4px', cursor: 'col-resize' }}
        >
          <div className='w-full pr-0'>{leftPane}</div>
          <div className='w-full '>{rightPane}</div>
        </SplitPane>
    </div>
  )
}

export default SplitPaneWrapper
