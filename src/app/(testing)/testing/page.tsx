"use client"
import React, { useState } from "react";
import { Tree, getBackendOptions, MultiBackend } from "@minoru/react-dnd-treeview";
import { DndProvider } from "react-dnd";

type Folder = {
    name: string;
    file: string;
    folders: Folder[];
};

const root: Folder = {
    name: "root",
    file: "",
    folders: [
        {
            name: "Folder A", file: "", folders: [
                { name: "File A1", file: "a1.txt", folders: [] },
            ]
        },
        {
            name: "Folder B", file: "", folders: [
                { name: "File B1", file: "b1.txt", folders: [] }
            ]
        },
    ],
};

type N0de = {
    id: number | string;
    parent: number | string;
    droppable?: boolean | undefined;
    text: string;
    parentObject?: Folder,
    object?: Folder
};

let idCounter = 1;
const flatList: N0de[] = [];
function traverse(folder: Folder, parentId: number | string, parentObject: Folder) {
    const id = idCounter++;
    const isFolder = folder.folders.length > 0 || (!folder.folders.length && folder.file === "");
    flatList.push({
        id,
        parent: parentId,
        droppable: isFolder,
        text: isFolder ? folder.name : folder.file,
        parentObject: parentObject,
        object: folder
    });
    for (const childFolder of folder.folders) {
        traverse(childFolder, id, folder);
    }
}
traverse(root, 0, root);

export default function Testing() {
    const [treeData, setTreeData] = useState<N0de[]>(flatList);

    const handleDrop = (
        newTree: N0de[],
        options: {
            dragSourceId?: number | string | undefined;
            dropTargetId: number | string;
            dragSource?: N0de;
            dropTarget?: N0de;
            destinationIndex?: number;
            relativeIndex?: number;
            monitor: any;
        }
    ) => {
        console.log("🎯 Dragged node:", options.dragSource);
        console.log("📍 Drop target:", options.dropTarget ?? "root");
        console.log("🚚 New tree data:", newTree);

        console.log(options.dragSource?.parentObject)
        console.log(options.dropTarget?.object)
        console.log(options.dragSource?.parentObject != options.dropTarget?.object)

        setTreeData(newTree);
    };

    return (
        <DndProvider backend={MultiBackend} options={getBackendOptions()}>
            <Tree
                tree={treeData}
                rootId={0}
                onDrop={handleDrop}
                classes={{
                    dropTarget: "drop-target"
                }}
                render={(node, { depth, isOpen, onToggle }) => (
                    <div style={{ marginLeft: depth * 20 }}>
                        {node.droppable && (
                            <span onClick={onToggle}>{isOpen ? "[-]" : "[+] "}</span>
                        )}
                        <span onClick={() => alert(node.text)}>
                            {node.text}
                        </span>
                    </div>
                )}
            />
        </DndProvider>
    );
}
