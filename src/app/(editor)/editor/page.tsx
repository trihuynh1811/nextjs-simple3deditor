"use client"

import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Environment, View, GizmoHelper, GizmoViewport, OrbitControls, OrthographicCamera, PerspectiveCamera, PivotControls, TransformControls, Center, useCursor, useGLTF, Html, useHelper, Grid } from "@react-three/drei";
import { OrbitControls as OrbitControlsJS } from "three/examples/jsm/controls/OrbitControls.js";
import * as THREE from "three";
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Leva, folder, useControls } from 'leva'
import { MutableRefObject, RefObject, Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { Dot } from 'lucide-react';
import { mod } from "three/tsl";
import { v4 } from "uuid";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Move } from 'lucide-react';
import { RefreshCcwDot } from 'lucide-react';
import { Grid3x3 } from 'lucide-react';
import { Scaling } from 'lucide-react';
import { escape } from "querystring";
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { Mesh, Object3D, Vector3 } from "three";

type XYZW = {
    x: number,
    y: number,
    z: number,
    w?: number
}

type Transform = {
    position: XYZW,
    rotation: XYZW,
    scale: XYZW
}

type CollapsableList = {
    id: string,
    name: string,
    isCollapsed: boolean
}

type Model = {
    uuid: string,
    name: string,
    model: THREE.Object3D | null,
    models: Model[],
    parent: Model | null,
    position: XYZW,
    rotation: XYZW,
    scale: XYZW,
    quaternion: XYZW,
    isGroup: boolean,
}

type ChosenModel = {
    model: Model,
    initialColor: string | THREE.MeshPhysicalMaterial
}

type ModelMaterial = {
    modelName: string,
    modelMaterial: THREE.MeshPhysicalMaterial
}

interface ModelProp {
    modelList: Model[],
    collapsableList: CollapsableList[],
    setModelList?: (value: Model[]) => void,
    setCollapsableList?: (value: CollapsableList[]) => void
}

interface ModelListProp {
    modelList: Model[],
    collapsableList: CollapsableList[],
    chosenModel: ChosenModel | undefined,
    chosenModelRef: RefObject<Model | undefined>,
    sceneRef: RefObject<THREE.Scene | null>,
    dragModelRef: RefObject<Model | undefined>,
    dragModelParentRef: RefObject<Model | undefined>,
    setChosenModel: (value: ChosenModel | undefined) => void,
    setCollapsableList: (value: CollapsableList[]) => void,
    setRefresh: (value: string) => void
}

interface RenderListModelProp {
    model: Model,
    collapsableList: CollapsableList[],
    k?: string,
    chosenModel: ChosenModel | undefined,
    chosenModelRef: RefObject<Model | undefined>,
    sceneRef: RefObject<THREE.Scene | null>,
    dragModelRef: RefObject<Model | undefined>,
    dragModelParentRef: RefObject<Model | undefined>,
    setChosenModel: (value: ChosenModel | undefined) => void,
    setCollapsableList: (value: CollapsableList[]) => void,
    setRefresh: (value: string) => void
}

interface RenderModelProp {
    model: Model,
    chosenModel: ChosenModel | undefined,
    inWireframeMode: boolean,
    chosenModelRef: RefObject<Model | undefined>,
    sceneRef: RefObject<THREE.Scene | null>,
    setChosenModel: (value: ChosenModel | undefined) => void
}

interface RenderModelsProp {
    models: Model[],
    chosenModel: ChosenModel | undefined,
    chosenModelRef: RefObject<Model | undefined>,
    modelMaterialArray: RefObject<ModelMaterial[]>,
    sceneRef: RefObject<THREE.Scene | null>,
    inWireframeMode: boolean,
    setChosenModel: (value: ChosenModel | undefined) => void
}

interface TransformProp {
    mode: string
    chosenModel: ChosenModel | undefined,
    chosenModelRef: RefObject<Model | undefined>,
    setChosenModel: (value: ChosenModel | undefined) => void,
    setRefresh: (value: string) => void
}

interface TransformModeOptionProp {
    chosenModel: ChosenModel | undefined,
    transformMode: string,
    inWireframeMode: boolean,
    setInWireframeMode: (value: boolean) => void
    setTransformMode: (value: string) => void
}

interface TransformEditorProp {
    chosenModel: ChosenModel | undefined,
    chosenModelRef: RefObject<Model | undefined>,
    setChosenModel: (value: ChosenModel | undefined) => void
}

interface OptionProp {
    modelList: Model[],
    collapsableList: CollapsableList[],
    sceneRef: RefObject<THREE.Scene | null>,
    modelMaterialArray: RefObject<ModelMaterial[]>,
    chosenModel: ChosenModel | undefined,
    chosenModelRef: RefObject<Model | undefined>,
    inWireframeMode: boolean,
    setModelList?: (value: Model[]) => void,
    setCollapsableList?: (value: CollapsableList[]) => void
    setChosenModel?: (value: ChosenModel | undefined) => void,
    setInWireframeMode: (value: boolean) => void,
}
interface ExportModelProp {
    sceneRef: RefObject<THREE.Scene | null>,
    modelList: Model[],
    chosenModelRef: RefObject<Model | undefined>,
    modelMaterialArrayRef: RefObject<ModelMaterial[]>,
    inWireframeMode: boolean,
    setChosenModel?: (value: ChosenModel | undefined) => void
    setInWireframeMode: (value: boolean) => void,
}

interface RestoreToOriginalProp {
    sceneRef: RefObject<THREE.Scene | null>,
    chosenModelRef: RefObject<Model | undefined>,
    modelMaterialArrayRef: RefObject<ModelMaterial[]>,
    setInWireframeMode: (value: boolean) => void,
    setChosenModel: (value: ChosenModel | undefined) => void
}

interface SceneRefProp {
    sceneRef: RefObject<THREE.Scene | null>
}

function isParent(item: Model, target: Model): boolean {
    if (target.uuid === item.uuid) return true;
    return item.models.some(child => isParent(child, target));
}

function isDescendant(item: Model, target: Model): boolean {
    if (item.parent == null) return false
    return target.uuid === item.parent.uuid;
}

function checkDragItem(e: any, item: Model, target: Model): boolean {
    e.stopPropagation()
    console.log(target)
    console.log(isDescendant(item, target))
    console.log(isParent(item, target))
    if (isParent(item, target)) {
        return false
    }
    if (isDescendant(item, target)) {
        return false
    }
    return true
}

function objectNaming(value: string, sceneRef: RefObject<THREE.Scene | null>) {
    let result = value
    let numberOfObjectWithSameName = 0;
    if (sceneRef.current != null) {
        sceneRef.current.traverse(x => {
            if (x.name.toLowerCase() == value.toLowerCase()) {
                numberOfObjectWithSameName++
            }
        })
    }
    return numberOfObjectWithSameName > 0 ? `${result}.${numberOfObjectWithSameName}` : result
}

function Helper() {
    const { size, scene } = useThree();

    const { gridSize, ...gridConfig } = useControls({
        Grid: folder({
            gridSize: [10.5, 10.5],
            cellSize: { value: 0.6, min: 0, max: 10, step: 0.1 },
            cellThickness: { value: 1, min: 0, max: 5, step: 0.1 },
            cellColor: '#6f6f6f',
            sectionSize: { value: 6, min: 0, max: 10, step: 0.1 },
            sectionThickness: { value: 1.5, min: 0, max: 5, step: 0.1 },
            sectionColor: '#9d4b4b',
            fadeDistance: { value: 100, min: 0, max: 100, step: 1 },
            fadeStrength: { value: 1, min: 0, max: 1, step: 0.1 },
            followCamera: false,
            infiniteGrid: true
        },
            { collapsed: true }
        )

    })
    const { camera, ...cameraConfig } = useControls({
        Camera: folder({
            camera: [0, 0],
            fov: 50,
            near: 0.1,
            far: 5000
        },
            { collapsed: true }
        )
    })
    const { testing, click, ...testingConfig } = useControls({
        Testing: folder({
            testing: [0, 0],
            click: false
        },
            { collapsed: true }
        )
    })

    if (click) {
        scene.children.forEach(x => console.log(x))
    }

    return (
        <>
            <GizmoHelper alignment="top-right" margin={[80, 80]}>
                <GizmoViewport axisColors={['#9d4b4b', '#2f7f4f', '#3b5b9d']} labelColor="white" />
            </GizmoHelper>
            <group position={[0, -0.5, 0]}>
                <Grid position={[0, -0.01, 0]} args={gridSize} {...gridConfig} />
            </group>
            <PerspectiveCamera
                castShadow
                makeDefault
                args={camera}
                position={[10, 12, 12]}
                aspect={size.width / size.height}
                onUpdate={(c: THREE.PerspectiveCamera) => c.updateProjectionMatrix()}
                {...cameraConfig}
            />
        </>
    )
}

function Light() {
    const { light, ...lightConfig } = useControls({
        Light: folder({
            light: [0, 0],
            position: { value: { x: 10, y: 12, z: 12 }, step: 0.1 },
            scale: { value: { x: 1, y: 1, z: 1 }, step: 0.1 },
            color: '#ffffff',
            intensity: { value: 10, min: 0, max: 10 * 10 },
            toggleLightRayCast: false
        },
            { collapsed: true }
        )
    })
    const lightRef = useRef<THREE.DirectionalLight | null>(null);

    useHelper(lightRef, lightConfig.toggleLightRayCast ? THREE.DirectionalLightHelper : THREE.DirectionalLight, 1, 'red');

    useEffect(() => {
        if (lightRef.current) {
            lightRef.current.position.set(lightConfig.position.x, lightConfig.position.y, lightConfig.position.z)
            lightRef.current.scale.set(lightConfig.scale.x, lightConfig.scale.y, lightConfig.scale.z)
            lightRef.current.intensity = lightConfig.intensity
            lightRef.current.color = new THREE.Color(lightConfig.color)
        }
    }, [lightConfig])

    return (
        <directionalLight
            ref={lightRef}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
        />
    )
}

function RenderModel({ model, chosenModel, inWireframeMode, chosenModelRef, sceneRef, setChosenModel }: RenderModelProp) {
    const onModelClick = (value: Model) => {
        console.log(value)
        if (sceneRef.current) {
            const objectInScene = sceneRef.current.getObjectByName(value.name)
            const initialMat = value.isGroup == false && objectInScene instanceof THREE.Mesh && objectInScene.material.clone()
            const cloneMat = value.isGroup == false && value.model instanceof THREE.Mesh && value.model!.material.clone()
            if (cloneMat.color != undefined) {
                cloneMat.map = null
                cloneMat.metalness = 0
                cloneMat.roughness = 1
                cloneMat.color.set('#99dfff')
                cloneMat.wireframe = inWireframeMode
            }
            if (chosenModel != undefined && chosenModel.model.model instanceof THREE.Mesh) {
                chosenModel.model.model.material = chosenModel.initialColor
                if (chosenModel.model.name == value.name) {
                    setChosenModel(undefined)
                    return
                }
            }
            if (value.isGroup == false) {
                if (value.model instanceof THREE.Mesh) {
                    value.model.material = cloneMat
                }
            }
            chosenModelRef.current = value
            setChosenModel({
                model: value,
                initialColor: value.model instanceof THREE.Mesh ? initialMat : ""
            })
        }
    }
    const rm = (m: Model) => {
        if (m.isGroup == true) {
            return (
                <group
                    name={m.name}
                    uuid={m.uuid}
                    position={[m.position.x, m.position.y, m.position.z]}
                    // rotation={[m.rotation.x, m.position.y, m.position.z]}
                    scale={[m.scale.x, m.scale.y, m.scale.z]}
                    quaternion={[m.quaternion.x, m.quaternion.y, m.quaternion.z, m.quaternion.w!]}
                >
                    {
                        m.models.map((v) => rm(v))
                    }
                </group>

            )
        }
        return (
            <mesh
                name={m.name}
                uuid={m.uuid}
                position={[m.position.x, m.position.y, m.position.z]}
                // rotation={[m.rotation.x, m.position.y, m.position.z]}
                scale={[m.scale.x, m.scale.y, m.scale.z]}
                quaternion={[m.quaternion.x, m.quaternion.y, m.quaternion.z, m.quaternion.w!]}
                onClick={(e) => {
                    e.stopPropagation()
                    onModelClick(m)
                }}
                geometry={m.model instanceof THREE.Mesh && m.model.geometry}
                material={m.model instanceof THREE.Mesh && m.model.material}
                userData={{ isMesh: true, originalMaterial: m.model instanceof THREE.Mesh && m.model.material.clone() }}
                castShadow
                receiveShadow
            />
        )
    }
    return (rm(model))
}

function RenderModels({ models, chosenModel, inWireframeMode, chosenModelRef, sceneRef, modelMaterialArray, setChosenModel }: RenderModelsProp) {
    const rendering = models.map((v) => <RenderModel key={v.uuid} model={v} chosenModel={chosenModel} inWireframeMode={inWireframeMode} chosenModelRef={chosenModelRef} sceneRef={sceneRef} setChosenModel={setChosenModel} />)
    useEffect(() => {
        if (sceneRef.current && modelMaterialArray.current.length > 0) {
            if (inWireframeMode == true) {
                sceneRef.current.traverse(child => {
                    if (child instanceof THREE.Mesh && child.userData.isMesh == true) {
                        const cloneMat = child.material.clone()
                        if (cloneMat.color != undefined) {
                            cloneMat.map = null
                            cloneMat.metalness = 0
                            cloneMat.roughness = 1
                            cloneMat.color.set('#000000')
                            cloneMat.wireframe = inWireframeMode
                            cloneMat.needsUpdate = true
                        }
                        child.material = new THREE.MeshPhysicalMaterial({ color: 0x000000, wireframe: true });
                    }
                })
                if (chosenModelRef.current != undefined && chosenModel != undefined) {
                    const initialMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, wireframe: true });
                    const cloneMat = initialMat.clone()
                    if (cloneMat.color != undefined) {
                        cloneMat.color.set('#99dfff')
                    }
                    if (chosenModelRef.current.isGroup == false) {
                        if (chosenModelRef.current.model instanceof THREE.Mesh) {
                            chosenModelRef.current.model.material = cloneMat
                        }
                    }
                    setChosenModel({
                        ...chosenModel,
                        initialColor: initialMat
                    })
                }
            }

            if (inWireframeMode == false) {
                sceneRef.current.traverse(child => {
                    if (child instanceof THREE.Mesh && child.userData.isMesh == true) {
                        const originalMat = modelMaterialArray.current.find(x => child.name.toLowerCase() == x.modelName.toLowerCase())
                        if (originalMat != undefined) {
                            console.log(originalMat)
                            child.material = originalMat.modelMaterial
                            child.material.needsUpdate = true
                        }
                    }
                })
                if (chosenModelRef.current != undefined && chosenModel != undefined && chosenModel.model.isGroup == false) {
                    const originalMat = modelMaterialArray.current.find(x => chosenModelRef.current!.name.toLowerCase() == x.modelName.toLowerCase())!.modelMaterial
                    const initialMat = originalMat
                    const cloneMat = originalMat.clone()
                    if (cloneMat.color != undefined) {
                        cloneMat.map = null
                        cloneMat.metalness = 0
                        cloneMat.roughness = 1
                        cloneMat.color.set('#99dfff')
                    }
                    if (chosenModelRef.current.isGroup == false) {
                        if (chosenModelRef.current.model instanceof THREE.Mesh) {
                            chosenModelRef.current.model.material = cloneMat
                        }
                    }
                    setChosenModel({
                        ...chosenModel,
                        initialColor: initialMat
                    })
                }
            }

        }
    }, [inWireframeMode, models])
    return rendering
}

function Model({ modelList, collapsableList, setModelList, setCollapsableList }: ModelProp) {
    const { scene } = useGLTF("/3DModel/chevrolet_corvette_c7.glb")
    const cL: CollapsableList[] = []
    let groupModel: Model = {
        uuid: "",
        name: "",
        model: null,
        models: [],
        parent: null,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 0, y: 0, z: 0 },
        quaternion: { x: 0, y: 0, z: 0, w: 0 },
        isGroup: false
    }

    function loopThroughModel(value: THREE.Object3D, parent: Model | null): Model {

        const model: Model = {
            uuid: value.uuid,
            name: value.name,
            model: value,
            models: [],
            parent: parent,
            position: {
                x: value.position.x,
                y: value.position.y,
                z: value.position.z
            },
            rotation: {
                x: value.rotation.x,
                y: value.rotation.y,
                z: value.rotation.z
            },
            scale: {
                x: value.scale.x,
                y: value.scale.y,
                z: value.scale.z
            },
            quaternion: {
                x: value.quaternion.x,
                y: value.quaternion.y,
                z: value.quaternion.z,
                w: value.quaternion.w
            },
            isGroup: value.children.length > 0
        }
        model.models = value.children.map((v) => loopThroughModel(v, model))

        return model
    }

    useEffect(() => {
        if (cL.length <= 0) {
            scene.traverse(x => {
                if (x instanceof THREE.Group || x.type == "Object3D") {
                    cL.push({
                        id: x.uuid,
                        name: x.name,
                        isCollapsed: true
                    })
                }
            })
            groupModel = loopThroughModel(scene, null)
            console.log(groupModel)
            setCollapsableList?.(collapsableList.concat(cL))
        }
        setModelList?.(modelList.concat(groupModel))
    }, [scene])

    return null
}

function RenderListModel({ model, collapsableList, k, chosenModel, chosenModelRef, sceneRef, dragModelRef, dragModelParentRef, setChosenModel, setCollapsableList, setRefresh }: RenderListModelProp) {
    const collapseList = () => {
        setCollapsableList(collapsableList.map((v) => {
            if (v.id == model.uuid) {
                v.isCollapsed = !v.isCollapsed
                return v
            }
            return v
        }))
    }
    const checkIsCollapsed = () => {
        return collapsableList.find(x => x.id == model.uuid)?.isCollapsed
    }
    const handleChosenModel = (value: Model) => {
        const initialMat = value.isGroup == false && value.model instanceof THREE.Mesh && value.model!.material.clone()
        const cloneMat = value.isGroup == false && value.model instanceof THREE.Mesh && value.model!.material.clone()
        if (cloneMat.color != undefined) {
            cloneMat.map = null
            cloneMat.metalness = 0
            cloneMat.roughness = 1
            cloneMat.color.set('#99dfff')
        }
        if (chosenModel != undefined) {
            if (chosenModel.model.model instanceof THREE.Mesh) {
                chosenModel.model.model.material = chosenModel.initialColor
            }
            if (chosenModel.model.name == value.name) {
                chosenModelRef.current = undefined
                setChosenModel(undefined)
                return
            }
        }
        if (value.isGroup == false) {
            console.log(value)
            if (value.model instanceof THREE.Mesh) {
                value.model.material = cloneMat
            }
        }
        chosenModelRef.current = value
        setChosenModel({
            model: value,
            initialColor: value.model instanceof THREE.Mesh ? initialMat : ""
        })
    }

    return model.isGroup ? (
        <div key={k} className="flex flex-col justify-center items-start w-full text-white px-2" draggable
            onDragStart={(e) => {
                e.stopPropagation()
                dragModelRef.current = model
                dragModelParentRef.current = model.parent != null ? model.parent : undefined
                if (chosenModel != undefined) {
                    if (chosenModel.model.model instanceof THREE.Mesh) {
                        chosenModel.model.model.material = chosenModel.initialColor
                    }
                    if (chosenModel.model.name == model.name) {
                        chosenModelRef.current = undefined
                        setChosenModel(undefined)
                        return
                    }
                }
            }}
            onDragEnter={(e: any) => {
                if (checkDragItem(e, dragModelRef.current!, model) == false) {
                    return
                }
            }}
            onDragOver={(e: any) => {
                if (checkDragItem(e, dragModelRef.current!, model) == false) {
                    return
                }

                e.target.parentNode.style.backgroundColor = "#c0c0c0"
                e.preventDefault()
            }
            }
            onDragLeave={
                (e: any) => {
                    e.target.parentNode.style.backgroundColor = ""
                    e.preventDefault()
                }
            }
            onDrop={(e: any) => {
                e.stopPropagation()
                if (sceneRef.current) {
                    if (dragModelRef.current != undefined) {
                        if (dragModelParentRef.current != undefined) {
                            const newModels: Model[] = dragModelParentRef.current.models.filter(x => x.name.toLowerCase() != dragModelRef.current?.name.toLowerCase())
                            dragModelParentRef.current.models = newModels
                        }
                        const newModel = dragModelRef.current
                        const draggedModel = sceneRef.current.getObjectByName(newModel.name)
                        const newParent = sceneRef.current.getObjectByName(model.name)

                        const worldPosition = new THREE.Vector3()
                        const worldScale = new THREE.Vector3()
                        const worldQuaternion = new THREE.Quaternion()

                        const localPosition = new THREE.Vector3();
                        const localQuaternion = new THREE.Quaternion();
                        const localScale = new THREE.Vector3();

                        draggedModel!.getWorldPosition(worldPosition);
                        draggedModel!.getWorldQuaternion(worldQuaternion);
                        draggedModel!.getWorldScale(worldScale);

                        const parentInverseMatrix = new THREE.Matrix4();
                        parentInverseMatrix.copy(newParent!.matrixWorld).invert();

                        const modelWorldMatrix = new THREE.Matrix4();
                        modelWorldMatrix.compose(worldPosition, worldQuaternion, worldScale);

                        const modelLocalMatrix = new THREE.Matrix4();
                        modelLocalMatrix.multiplyMatrices(parentInverseMatrix, modelWorldMatrix);

                        const parentQuat = new THREE.Quaternion();
                        newParent?.getWorldQuaternion(parentQuat);

                        modelLocalMatrix.decompose(localPosition, localQuaternion, localScale);

                        const localRotation = new THREE.Euler().setFromQuaternion(localQuaternion, "XYZ")

                        newModel.model!.updateMatrixWorld(true)
                        newParent!.updateMatrixWorld(true)
                        newModel.model!.matrixAutoUpdate = false

                        newModel.position = { x: localPosition.x, y: localPosition.y, z: localPosition.z }
                        newModel.scale = { x: localScale.x, y: localScale.y, z: localScale.z }
                        newModel.quaternion = { x: localQuaternion.x, y: localQuaternion.y, z: localQuaternion.z, w: localQuaternion.w }
                        newModel.rotation = { x: localRotation.x, y: localRotation.y, z: localRotation.z }

                        console.log(localRotation)
                        console.log(localQuaternion)

                        dragModelRef.current!.parent = model
                        model.models.push(newModel!)
                        dragModelRef.current = undefined
                        dragModelParentRef.current = undefined
                        setRefresh(v4())
                    }
                }
                e.target.parentNode.style.backgroundColor = ""
            }}
        >
            <span className={`${chosenModel != undefined && chosenModel.model.name == model.name && "bg-slate-400"} flex justify-start items-center space-x-2`}>
                <span className="cursor-pointer" onClick={collapseList}>
                    {
                        checkIsCollapsed() == true ? <ChevronRight /> : <ChevronDown />
                    }
                </span>
                <span onClick={() => handleChosenModel(model)} className="cursor-pointer">{model.name}</span>
            </span>
            {
                collapsableList.find(x => x.id == model.uuid)?.isCollapsed == false &&
                (<span>
                    {
                        model.models.map((v) => <RenderListModel
                            key={v.uuid}
                            model={v}
                            collapsableList={collapsableList}
                            k={v.uuid}
                            chosenModel={chosenModel}
                            chosenModelRef={chosenModelRef}
                            sceneRef={sceneRef}
                            dragModelRef={dragModelRef}
                            dragModelParentRef={dragModelParentRef}
                            setChosenModel={setChosenModel}
                            setCollapsableList={setCollapsableList}
                            setRefresh={setRefresh}
                        />
                        )
                    }
                </span>)
            }
        </div>
    )
        :
        (<div key={k} className="flex flex-col justify-center items-start w-full text-white px-2" draggable
            onDragStart={(e) => {
                e.stopPropagation()
                dragModelRef.current = model
                dragModelParentRef.current = model.parent != null ? model.parent : undefined
                if (chosenModel != undefined) {
                    if (chosenModel.model.model instanceof THREE.Mesh) {
                        chosenModel.model.model.material = chosenModel.initialColor
                    }
                    if (chosenModel.model.name == model.name) {
                        chosenModelRef.current = undefined
                        setChosenModel(undefined)
                        return
                    }
                }
            }}
            onDragOver={(e: any) => {
                return
            }
            }
            onDragLeave={
                (e: any) => {
                    return
                }
            }
            onDrop={(e: any) => {
                e.target.parentNode.style.backgroundColor = ""
            }}
        >
            <span className={`${chosenModel != undefined && chosenModel.model.name == model.name && "bg-slate-400"} flex justify-start items-center space-x-2`}>
                <span><Dot /></span>
                <span onClick={() => handleChosenModel(model)} className="cursor-pointer">{model.name}</span>
            </span>
        </div>)
}

function ModelList({ modelList, collapsableList, chosenModel, chosenModelRef, sceneRef, dragModelRef, dragModelParentRef, setChosenModel, setCollapsableList, setRefresh }: ModelListProp) {
    return (
        <div className="flex flex-col justify-start items-center py-2 space-y-2 overflow-auto h-full">
            {modelList.map((v) => {
                return (
                    <RenderListModel
                        key={v.uuid}
                        model={v}
                        k={v.uuid}
                        chosenModel={chosenModel}
                        chosenModelRef={chosenModelRef}
                        sceneRef={sceneRef}
                        dragModelRef={dragModelRef}
                        dragModelParentRef={dragModelParentRef}
                        collapsableList={collapsableList}
                        setChosenModel={setChosenModel}
                        setCollapsableList={setCollapsableList}
                        setRefresh={setRefresh}
                    />
                )
            })
            }
        </div >
    )
}

function disposeObject(object: Object3D) {
    object.traverse((child) => {
        if ((child as Mesh).geometry) {
            (child as Mesh).geometry.dispose();
        }
        if ((child as any).geometry) {
            (child as any).geometry.dispose();
        }
        if ((child as any).material) {
            if (Array.isArray((child as any).material)) {
                (child as any).material.forEach((material: any) => material.dispose());
            } else {
                (child as any).material.dispose();
            }
        }
    });
}

function ExportGLTF({ sceneRef, modelList, chosenModelRef, modelMaterialArrayRef, inWireframeMode, setChosenModel, setInWireframeMode }: ExportModelProp) {
    if (!sceneRef.current) return

    function restoreToOriginal() {
        if (sceneRef.current == null) {
            return
        }

        setInWireframeMode(false)
        setChosenModel?.(undefined)
        chosenModelRef.current = undefined

        sceneRef.current.traverse(child => {
            if (child instanceof THREE.Mesh && child.userData.isMesh == true) {
                const originalMat = modelMaterialArrayRef.current.find(x => child.name.toLowerCase() == x.modelName.toLowerCase())
                if (originalMat != undefined) {
                    console.log(originalMat)
                    child.material = originalMat.modelMaterial
                    child.material.needsUpdate = true
                }
            }
        })

    }

    const getParentChildren = (object: THREE.Object3D) => {
        const worldPosition = new Vector3();
        const worldQuaternion = new THREE.Quaternion();
        const worldScale = new THREE.Vector3();
        const newObject = object.children[0]
        newObject.updateMatrixWorld(true)
        newObject.name = object.name
        newObject.matrixWorld.decompose(worldPosition, worldQuaternion, worldScale)
        return newObject
    }

    const getChildren = (object: THREE.Object3D) => {
        const worldPosition = new Vector3();
        const worldQuaternion = new THREE.Quaternion();
        const worldScale = new THREE.Vector3();
        const newObject = object
        newObject.updateMatrixWorld(true)
        newObject.matrixWorld.decompose(worldPosition, worldQuaternion, worldScale)
        return newObject
    }

    function removeTransformControlsGizmos(scene: THREE.Scene) {
        const objectsToRemove: Object3D[] = [];

        scene.traverse((child) => {
            if (child.type === 'TransformControlsGizmo' || child.type == 'TransformControlsPlane' || child.type == 'PerspectiveCamera' || child.type == 'AmbientLight' || child.type == 'DirectionalLight') {
                objectsToRemove.push(child);
            }
        })
        scene.children.forEach(child => {
            console.log('all child: ', child)
            if ((child instanceof THREE.Group || child.type == 'Object3D' || child.type == 'Group') && child.children.length <= 0) {
                console.log('empty child: ', child)
                objectsToRemove.push(child)
            }
            if (child.userData.isDeleted == true) {
                objectsToRemove.push(child)
            }
            else {
                if (!child.visible) {
                    child.userData = { ...child.userData, isHidden: !child.visible }
                }
            }

        })

        objectsToRemove.forEach((object) => {
            disposeObject(object)
            if (object.parent) {
                object.parent.remove(object);
            }
            else {
                scene.remove(object)
            }
        });
        scene.userData = { isModified: true }
    }

    function junkRemoval(scene: THREE.Scene) {
        const objectsToRemove: Object3D[] = [];
        const result = scene.children.filter(child =>
            !modelList.some(model => model.name.toLowerCase() == child.name.toLowerCase())
        );

        result.forEach(element => {
            objectsToRemove.push(element)
        });

        objectsToRemove.forEach((object) => {
            disposeObject(object)
            if (object.parent) {
                object.parent.remove(object);
            }
            else {
                scene.remove(object)
            }
        });
        scene.userData = { isModified: true }
    }

    const exportFile = () => {
        if (inWireframeMode == true) {
            alert('Turn off wireframe mode before exporting anything!')
            return
        }
        const clonedScene = sceneRef.current!.clone();

        console.log(clonedScene.clone())
        removeTransformControlsGizmos(clonedScene)
        console.log(clonedScene)
        junkRemoval(clonedScene)
        console.log(clonedScene)
        const exporter = new GLTFExporter();
        exporter.parse(
            clonedScene,
            async function (result) {
                saveArrayBuffer(result, `model.glb`);
            },
            // called when there is an error in the generation
            function (error) {
                console.log('An error happened: ', error);
            },
            {
                binary: true,
                onlyVisible: false
            }
        );
    }

    function saveArrayBuffer(buffer: any, filename: string) {
        save(new Blob([buffer], { type: "application/octet-stream" }), filename);
    }

    const link = document.createElement("a");
    link.style.display = "none";
    document.body.appendChild(link);

    function save(blob: any, filename: string) {
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
    }
    return (
        <button className="w-fit py-2 px-3 rounded-2xl flex justify-center items-center" onClick={() => {

            exportFile()
        }}>
            <Label className="text-white">Export</Label>
        </button>
    )
}

function Options({ modelList, collapsableList, sceneRef, modelMaterialArray, chosenModel, chosenModelRef, inWireframeMode, setModelList, setCollapsableList, setChosenModel, setInWireframeMode }: OptionProp) {

    function loopThroughModel(value: THREE.Object3D, parent: Model | null): Model {
        const model: Model = {
            uuid: value.uuid,
            name: objectNaming(value.name, sceneRef),
            model: value,
            models: [],
            parent: parent,
            position: {
                x: value.position.x,
                y: value.position.y,
                z: value.position.z
            },
            rotation: {
                x: value.rotation.x,
                y: value.rotation.y,
                z: value.rotation.z
            },
            scale: {
                x: value.scale.x,
                y: value.scale.y,
                z: value.scale.z
            },
            quaternion: {
                x: value.quaternion.x,
                y: value.quaternion.y,
                z: value.quaternion.z,
                w: value.quaternion.w
            },
            isGroup: value.children.length > 0
        };
        if (value instanceof THREE.Mesh) {
            modelMaterialArray.current.push({
                modelName: objectNaming(value.name, sceneRef),
                modelMaterial: value.material
            })
        }

        model.models = value.children.map((v) => loopThroughModel(v, model))

        return model
    }

    const loadModel = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        const cL: CollapsableList[] = []
        let groupModel: Model = {
            uuid: "",
            name: "",
            model: null,
            models: [],
            parent: null,
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0 },
            scale: { x: 0, y: 0, z: 0 },
            quaternion: { x: 0, y: 0, z: 0, w: 0 },
            isGroup: false
        }

        if (file) {
            const url = URL.createObjectURL(file);
            const loader = new GLTFLoader();

            loader.load(
                url,
                (gltf) => {
                    const model = gltf.scene;
                    model.traverse(x => {
                        if (x instanceof THREE.Group || x.type == "Object3D") {
                            cL.push({
                                id: x.uuid,
                                name: x.name,
                                isCollapsed: true
                            })
                        }
                    })
                    groupModel = loopThroughModel(model, null)
                    console.log(groupModel)
                    console.log(modelMaterialArray.current)
                    setCollapsableList?.(collapsableList.concat(cL))
                    setModelList?.(modelList.concat(groupModel))
                    URL.revokeObjectURL(url);
                },
                undefined,
                (error) => {
                    console.error('An error occurred while loading the model:', error);
                }
            );
        }
    }

    return (
        <div className="flex py-2 px-2 border-b border-b-slate-400">
            <span className="w-full flex justify-center items-center">
                <Label htmlFor="import" className="text-white cursor-pointer">Import</Label>
                <Input
                    type="file"
                    name="import"
                    id="import"
                    className="w-0 h-0 p-0 m-0 hidden"
                    onChange={(e) => loadModel(e)}
                />
            </span>
            <span className="w-full flex justify-center items-center">
                <ExportGLTF
                    sceneRef={sceneRef}
                    modelList={modelList}
                    chosenModelRef={chosenModelRef}
                    modelMaterialArrayRef={modelMaterialArray}
                    inWireframeMode={inWireframeMode}
                    setChosenModel={setChosenModel}
                    setInWireframeMode={setInWireframeMode}
                />
            </span>
        </div >
    )
}

function Transform({ mode, chosenModel, chosenModelRef, setChosenModel, setRefresh }: TransformProp) {
    const { scene } = useThree()
    const chosenObjectInSceneRef = useRef<THREE.Object3D | undefined>(undefined)

    useEffect(() => {
        console.log(chosenModel)
        if (chosenModel != undefined && chosenModelRef.current != undefined) {
            chosenObjectInSceneRef.current = scene.getObjectByName(chosenModel.model.name)
            if (chosenObjectInSceneRef.current) {
                chosenObjectInSceneRef.current.position.set(chosenModel.model.position.x, chosenModel.model.position.y, chosenModel.model.position.z)
                chosenObjectInSceneRef.current.rotation.set(chosenModel.model.rotation.x, chosenModel.model.rotation.y, chosenModel.model.rotation.z)
                chosenObjectInSceneRef.current.scale.set(chosenModel.model.scale.x, chosenModel.model.scale.y, chosenModel.model.scale.z)
            }
            setRefresh(v4())
        }
        if (chosenModel == undefined || chosenModelRef.current == undefined) {
            chosenObjectInSceneRef.current = undefined
            setRefresh(v4())
        }
    }, [chosenModel])

    const handleTransformChanges = () => {
        console.log(1)
        if (chosenObjectInSceneRef.current && chosenModel != undefined && chosenModelRef.current != undefined) {
            console.log(2)
            chosenModelRef.current.position = { x: chosenObjectInSceneRef.current.position.x, y: chosenObjectInSceneRef.current.position.y, z: chosenObjectInSceneRef.current.position.z }
            chosenModelRef.current.rotation = { x: chosenObjectInSceneRef.current.rotation.x, y: chosenObjectInSceneRef.current.rotation.y, z: chosenObjectInSceneRef.current.rotation.z }
            chosenModelRef.current.scale = { x: chosenObjectInSceneRef.current.scale.x, y: chosenObjectInSceneRef.current.scale.y, z: chosenObjectInSceneRef.current.scale.z }
            setChosenModel({
                ...chosenModel,
                model: {
                    ...chosenModel.model,
                    position: { x: chosenObjectInSceneRef.current.position.x, y: chosenObjectInSceneRef.current.position.y, z: chosenObjectInSceneRef.current.position.z },
                    rotation: { x: chosenObjectInSceneRef.current.rotation.x, y: chosenObjectInSceneRef.current.rotation.y, z: chosenObjectInSceneRef.current.rotation.z },
                    scale: { x: chosenObjectInSceneRef.current.scale.x, y: chosenObjectInSceneRef.current.scale.y, z: chosenObjectInSceneRef.current.scale.z }
                }
            })
        }
    }
    return (
        chosenModelRef.current != undefined && chosenObjectInSceneRef.current != undefined && <TransformControls object={chosenObjectInSceneRef.current} mode={mode} onChange={handleTransformChanges} position={[0, 1, 0]} />
    )
}

function TransformModeOptions({ chosenModel, transformMode, inWireframeMode, setTransformMode, setInWireframeMode }: TransformModeOptionProp) {
    return (
        <div className="absolute top-5 left-5 z-50 flex flex-col space-y-4">
            <div className="flex flex-col rounded-xl">
                <div className="bg-slate-500 px-2 py-2 border-b rounded-t-xl border-b-black cursor-pointer" onClick={() => setTransformMode("translate")}>
                    <Move style={{ color: transformMode == "translate" && chosenModel != undefined ? "white" : "black" }} />
                </div>
                <div className="bg-slate-500 px-2 py-2 cursor-pointer" onClick={() => setTransformMode("rotate")}>
                    <RefreshCcwDot style={{ color: transformMode == "rotate" && chosenModel != undefined ? "white" : "black" }} />
                </div>
                <div className="bg-slate-500 px-2 py-2 border-t rounded-b-xl border-t-black cursor-pointer" onClick={() => setTransformMode("scale")}>
                    <Scaling style={{ color: transformMode == "scale" && chosenModel != undefined ? "white" : "black" }} />
                </div>
            </div>
            <div className="rounded-full px-2 py-2 bg-slate-500 cursor-pointer" onClick={() => setInWireframeMode(!inWireframeMode)}>
                <Grid3x3 style={{ color: inWireframeMode ? "white" : "black" }} />
            </div>
        </div>
    )
}

function TransformEditor({ chosenModel, chosenModelRef, setChosenModel }: TransformEditorProp) {
    const [transform, setTransform] = useState<Transform>({
        position: {
            x: chosenModel != undefined ? chosenModel.model.position.x : 0,
            y: chosenModel != undefined ? chosenModel.model.position.y : 0,
            z: chosenModel != undefined ? chosenModel.model.position.z : 0
        },
        rotation: {
            x: chosenModel != undefined ? THREE.MathUtils.radToDeg(chosenModel.model.rotation.x) : 0,
            y: chosenModel != undefined ? THREE.MathUtils.radToDeg(chosenModel.model.rotation.y) : 0,
            z: chosenModel != undefined ? THREE.MathUtils.radToDeg(chosenModel.model.rotation.z) : 0
        },
        scale: {
            x: chosenModel != undefined ? chosenModel.model.scale.x : 0,
            y: chosenModel != undefined ? chosenModel.model.scale.y : 0,
            z: chosenModel != undefined ? chosenModel.model.scale.z : 0
        }
    })

    useEffect(() => {
        setTransform({
            position: {
                x: chosenModel != undefined ? chosenModel.model.position.x : 0,
                y: chosenModel != undefined ? chosenModel.model.position.y : 0,
                z: chosenModel != undefined ? chosenModel.model.position.z : 0
            },
            rotation: {
                x: chosenModel != undefined ? THREE.MathUtils.radToDeg(chosenModel.model.rotation.x) : 0,
                y: chosenModel != undefined ? THREE.MathUtils.radToDeg(chosenModel.model.rotation.y) : 0,
                z: chosenModel != undefined ? THREE.MathUtils.radToDeg(chosenModel.model.rotation.z) : 0
            },
            scale: {
                x: chosenModel != undefined ? chosenModel.model.scale.x : 0,
                y: chosenModel != undefined ? chosenModel.model.scale.y : 0,
                z: chosenModel != undefined ? chosenModel.model.scale.z : 0
            }
        })
    }, [chosenModel])

    const handleTransformChange = (e: any, type: string) => {
        if (chosenModel == undefined || chosenModelRef.current == undefined) {
            return
        }
        const value = e.target.value
        switch (type) {
            case "position":
                setTransform({
                    ...transform,
                    position: {
                        ...transform.position,
                        [e.target.name]: e.target.value
                    }
                })

                if (e.key == "Enter") {
                    if (isNaN(parseFloat(value))) {
                        setTransform({
                            ...transform,
                            position: {
                                ...transform.position,
                                [e.target.name]: 0
                            }
                        })
                    }
                    else {
                        const currentPosition: XYZW = { x: chosenModel.model.position.x, y: chosenModel.model.position.y, z: chosenModel.model.position.z, w: 0 }
                        const newPosition: XYZW = { ...currentPosition, [e.target.name]: parseFloat(value) }
                        chosenModelRef.current.position = { x: newPosition.x, y: newPosition.y, z: newPosition.z }
                        setTransform({
                            ...transform,
                            position: {
                                ...transform.position,
                                [e.target.name]: parseFloat(value)
                            }
                        })
                        setChosenModel({
                            ...chosenModel,
                            model: {
                                ...chosenModel.model,
                                position: {
                                    ...chosenModel.model.position,
                                    [e.target.name]: parseFloat(value)
                                }
                            }
                        })
                    }

                }
                break;
            case "rotation":
                setTransform({
                    ...transform,
                    rotation: {
                        ...transform.rotation,
                        [e.target.name]: e.target.value
                    }
                })

                if (e.key == "Enter") {
                    if (isNaN(parseFloat(value))) {
                        setTransform({
                            ...transform,
                            rotation: {
                                ...transform.rotation,
                                [e.target.name]: 0
                            }
                        })
                    }
                    else {
                        const currentRotation: XYZW = { x: chosenModel.model.rotation.x, y: chosenModel.model.rotation.y, z: chosenModel.model.rotation.z, w: chosenModel.model.rotation.w }
                        const rotationRadians = (parseFloat(value) * Math.PI) / 180;
                        const newRotation: XYZW = { ...currentRotation, [e.target.name]: rotationRadians }
                        chosenModelRef.current.rotation = { x: newRotation.x, y: newRotation.y, z: newRotation.z }
                        setTransform({
                            ...transform,
                            rotation: {
                                ...transform.rotation,
                                [e.target.name]: THREE.MathUtils.radToDeg(parseFloat(value))
                            }
                        })
                        setChosenModel({
                            ...chosenModel,
                            model: {
                                ...chosenModel.model,
                                rotation: {
                                    ...chosenModel.model.rotation,
                                    [e.target.name]: rotationRadians
                                }
                            }
                        })
                    }
                }
                break;
            case "scale":
                setTransform({
                    ...transform,
                    scale: {
                        ...transform.scale,
                        [e.target.name]: e.target.value
                    }
                })

                if (e.key == "Enter") {
                    if (isNaN(parseFloat(value))) {
                        setTransform({
                            ...transform,
                            scale: {
                                ...transform.scale,
                                [e.target.name]: 0
                            }
                        })
                    }
                    else {
                        const currentScale: XYZW = { x: chosenModel.model.scale.x, y: chosenModel.model.scale.y, z: chosenModel.model.scale.z, w: 0 }
                        const newScale: XYZW = { ...currentScale, [e.target.name]: parseFloat(value) }
                        setTransform({
                            ...transform,
                            scale: {
                                ...transform.scale,
                                [e.target.name]: parseFloat(value)
                            }
                        })
                        chosenModelRef.current.scale = { x: newScale.x, y: newScale.y, z: newScale.z }
                        setChosenModel({
                            ...chosenModel,
                            model: {
                                ...chosenModel.model,
                                scale: {
                                    ...chosenModel.model.scale,
                                    [e.target.name]: parseFloat(value)
                                }
                            }
                        })
                    }
                }
                break;
        }
    }

    return chosenModel != undefined ?
        (
            <div className="flex flex-col space-y-2 px-2 h-1/5">
                <div className="flex flex-col space-y-2">
                    <div className="text-white">
                        <Label className="font-bold text-base">
                            Position
                        </Label>
                    </div>
                    <div className="flex flex-col space-y-2">
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                x
                            </Label>
                            <Input
                                type="text"
                                name="x"
                                value={transform.position.x}
                                onChange={(e) => handleTransformChange(e, "position")}
                                onKeyDown={(e) => handleTransformChange(e, "position")}
                            />
                        </div>
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                y
                            </Label>
                            <Input
                                type="text"
                                name="y"
                                value={transform.position.y}
                                onChange={(e) => handleTransformChange(e, "position")}
                                onKeyDown={(e) => handleTransformChange(e, "position")}
                            />
                        </div>
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                z
                            </Label>
                            <Input
                                type="text"
                                name="z"
                                value={transform.position.z}
                                onChange={(e) => handleTransformChange(e, "position")}
                                onKeyDown={(e) => handleTransformChange(e, "position")}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-col space-y-2">
                    <div className="text-white">
                        <Label className="font-bold text-base">
                            Rotation
                        </Label>
                    </div>
                    <div className="flex flex-col space-y-2">
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                x
                            </Label>
                            <Input
                                type="text"
                                name="x"
                                value={transform.rotation.x}
                                onChange={(e) => handleTransformChange(e, "rotation")}
                                onKeyDown={(e) => handleTransformChange(e, "rotation")}
                            />
                        </div>
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                y
                            </Label>
                            <Input
                                type="text"
                                name="y"
                                value={transform.rotation.y}
                                onChange={(e) => handleTransformChange(e, "rotation")}
                                onKeyDown={(e) => handleTransformChange(e, "rotation")}
                            />
                        </div>
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                z
                            </Label>
                            <Input
                                type="text"
                                name="z"
                                value={transform.rotation.z}
                                onChange={(e) => handleTransformChange(e, "rotation")}
                                onKeyDown={(e) => handleTransformChange(e, "rotation")}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex flex-col space-y-2">
                    <div className="text-white">
                        <Label className="font-bold text-base">
                            Scale
                        </Label>
                    </div>
                    <div className="flex flex-col space-y-2">
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                x
                            </Label>
                            <Input
                                type="text"
                                name="x"
                                value={transform.scale.x}
                                onChange={(e) => handleTransformChange(e, "scale")}
                                onKeyDown={(e) => handleTransformChange(e, "scale")}
                            />
                        </div>
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                y
                            </Label>
                            <Input
                                type="text"
                                name="y"
                                value={transform.scale.y}
                                onChange={(e) => handleTransformChange(e, "scale")}
                                onKeyDown={(e) => handleTransformChange(e, "scale")}
                            />
                        </div>
                        <div className="flex justify-center items-center text-white space-x-2 text-2xl">
                            <Label className="font-semibold text-xl">
                                z
                            </Label>
                            <Input
                                type="text"
                                name="z"
                                value={transform.scale.z}
                                onChange={(e) => handleTransformChange(e, "scale")}
                                onKeyDown={(e) => handleTransformChange(e, "scale")}
                            />
                        </div>
                    </div>
                </div>
            </div>
        )
        :
        (
            <></>
        )
}

function SceneRef({ sceneRef }: SceneRefProp) {
    const { scene } = useThree()

    useEffect(() => {
        sceneRef.current = scene
    }, [])

    return null;
}

export default function Editor() {
    const [modelList, setModelList] = useState<Model[]>([])
    const [collapsableList, setCollapsableList] = useState<CollapsableList[]>([])
    const [transformMode, setTransformMode] = useState<string>("translate")
    const [inWireframeMode, setInWireframeMode] = useState<boolean>(false)
    const [chosenModel, setChosenModel] = useState<ChosenModel | undefined>(undefined)
    const chosenModelRef = useRef<Model | undefined>(undefined)
    const sceneRef = useRef<THREE.Scene | null>(null)
    const dragModelRef = useRef<Model | undefined>(undefined)
    const dragModelParentRef = useRef<Model | undefined>(undefined)
    const moveModelRef = useRef<Model | undefined>(undefined)
    const [removeModelUUID, setRemoveModelUUID] = useState<string>("")
    const modelMaterialArray = useRef<ModelMaterial[]>([])

    const [refresh, setRefresh] = useState<string>("")
    const moveModelOut = (e: any) => {
        if (e.altKey && e.key.toLowerCase() == 'p') {
            if (chosenModelRef.current != undefined && chosenModelRef.current.parent != null) {
                const newModels: Model[] = chosenModelRef.current.parent.models.filter(x => x.name.toLowerCase() != chosenModelRef.current!.name.toLowerCase())
                chosenModelRef.current.parent.models = newModels

                const model: Model = chosenModelRef.current
                const modelInScene = sceneRef.current!.getObjectByName(model.name)

                const worldPosition = new THREE.Vector3()
                const worldScale = new THREE.Vector3()
                const worldQuaternion = new THREE.Quaternion()

                modelInScene!.getWorldPosition(worldPosition)
                modelInScene!.getWorldQuaternion(worldQuaternion)
                modelInScene!.getWorldScale(worldScale)
                const worldRotation = new THREE.Euler().setFromQuaternion(worldQuaternion, 'XYZ');

                chosenModelRef.current.model!.updateMatrixWorld(true)
                chosenModelRef.current.model!.parent!.updateMatrixWorld(true)
                chosenModelRef.current.model!.matrixAutoUpdate = false

                chosenModelRef.current.parent = null
                chosenModelRef.current.position = { x: worldPosition.x, y: worldPosition.y, z: worldPosition.z }
                chosenModelRef.current.scale = { x: worldScale.x, y: worldScale.y, z: worldScale.z }
                chosenModelRef.current.quaternion = { x: worldQuaternion.x, y: worldQuaternion.y, z: worldQuaternion.z, w: worldQuaternion.w }
                chosenModelRef.current.rotation = { x: worldRotation.x, y: worldRotation.y, z: worldRotation.z }

                console.log(model)
                moveModelRef.current = chosenModelRef.current
                chosenModelRef.current = undefined
                setChosenModel(undefined)
                setModelList(prev => [...prev, model])
            }
        }
    }
    const deleteModel = (e: any) => {
        if (e.key === 'Delete') {
            if (chosenModelRef.current != undefined) {
                console.log(modelMaterialArray.current)
                deleteModelMaterial(chosenModelRef.current)
                if (chosenModelRef.current.parent == null) {
                    console.log(chosenModelRef.current.uuid)
                    console.log(modelList.find(x => x.uuid == chosenModelRef.current!.uuid))
                    console.log(modelMaterialArray.current)
                    setModelList(
                        prev =>
                            prev.filter(item => item.uuid != chosenModelRef.current!.uuid)
                    )
                    setRemoveModelUUID(chosenModelRef.current!.uuid)
                    return
                }
                if (chosenModelRef.current.parent != null) {
                    const newModels: Model[] = chosenModelRef.current.parent.models.filter(x => x.name.toLowerCase() != chosenModelRef.current!.name.toLowerCase())
                    chosenModelRef.current.parent.models = newModels
                    chosenModelRef.current = undefined
                    console.log(modelMaterialArray.current)
                    setChosenModel(undefined)
                    setRefresh(v4())
                    return
                }
            }
        }
    }
    const duplicateModel = (e: any) => {
        if (e.ctrlKey && e.key.toLowerCase() == 'd') {
            if (chosenModelRef.current != undefined) {
                const duplicatedObject = { ...chosenModelRef.current }
                loopThroughModel(duplicatedObject)
                console.log(duplicatedObject)
                if (chosenModelRef.current.parent != null) {
                    chosenModelRef.current.parent.models.push(duplicatedObject)
                }
                if (chosenModelRef.current.parent == null) {
                    setModelList(prev => [...prev, duplicatedObject])
                }
                const initialMat = duplicatedObject.isGroup == false && duplicatedObject.model instanceof THREE.Mesh ? modelMaterialArray.current.find(x => x.modelName.toLowerCase() == duplicatedObject.name.toLowerCase())!.modelMaterial : ""
                // chosenModelRef.current = duplicatedObject
                // setChosenModel({
                //     model: duplicatedObject,
                //     initialColor: duplicatedObject.model instanceof THREE.Mesh ? initialMat : ""
                // })

                if (chosenModelRef.current.model instanceof THREE.Mesh) {
                    const currentModelInitialMat = modelMaterialArray.current.find(x => x.modelName.toLowerCase() == chosenModelRef.current!.name.toLowerCase())!.modelMaterial
                    chosenModelRef.current.model.material = currentModelInitialMat
                }
                console.log(modelMaterialArray)
                chosenModelRef.current = undefined
                setChosenModel(undefined)
            }
        }
    }
    const loopThroughModel = (value: Model) => {
        const renameModelName = objectNaming(value.name, sceneRef)
        if (chosenModelRef.current != undefined && chosenModelRef.current.model instanceof THREE.Mesh && modelMaterialArray.current) {
            const clonedModel = chosenModelRef.current!.model!.clone()
            const duplicatedModelMaterial = modelMaterialArray.current.find(x => x.modelName.toLowerCase() == value.name.toLowerCase())!.modelMaterial.clone()
            duplicatedModelMaterial.uuid = v4()
            console.log(duplicatedModelMaterial)
            value.model = clonedModel
            if (value.isGroup == false && value.model instanceof THREE.Mesh) {
                value.model.material = duplicatedModelMaterial
            }

            modelMaterialArray.current.push({
                modelName: renameModelName,
                modelMaterial: duplicatedModelMaterial
            })
        }
        value.name = renameModelName
        value.uuid = v4()
        if (value.model != null) {
            value.model.name = renameModelName
        }
        console.log(value)
        value.models.map((v) => loopThroughModel(v))
    }

    const deleteModelMaterial = (value: Model) => {
        if (chosenModelRef.current != undefined && modelMaterialArray.current) {
            modelMaterialArray.current = modelMaterialArray.current.filter(x => x.modelName.toLowerCase() != value.name.toLowerCase())
        }
        value.models.map((v) => deleteModelMaterial(v))
    }


    useEffect(() => {
        window.addEventListener('keydown', (e: any) => moveModelOut(e))
        window.addEventListener('keydown', (e: any) => deleteModel(e))
        window.addEventListener('keydown', (e: any) => duplicateModel(e))

        return () => {
            window.removeEventListener('keydown', moveModelOut);
            window.removeEventListener('keydown', deleteModel);
            window.removeEventListener('keydown', duplicateModel);
        };
    }, [])

    useEffect(() => {
        console.log(modelList)
        console.log(chosenModel)
        console.log(moveModelRef.current)
        if (moveModelRef.current) {
            const value = moveModelRef.current
            const initialMat = value.isGroup == false && value.model instanceof THREE.Mesh ? modelMaterialArray.current.find(x => x.modelName.toLowerCase() == value.name.toLowerCase())!.modelMaterial : ""
            chosenModelRef.current = value
            setChosenModel({
                model: value,
                initialColor: value.model instanceof THREE.Mesh ? initialMat : ""
            })
            moveModelRef.current = undefined
        }

    }, [modelList, chosenModel])

    useEffect(() => {
        if (removeModelUUID != "") {
            chosenModelRef.current = undefined
            setChosenModel(undefined)
        }
    }, [removeModelUUID])

    return (
        <div className="flex w-full h-screen bg-[#303035] overflow-hidden">
            <span className="w-1/5 overflow-auto flex flex-col pb-2 space-y-1">
                <Suspense fallback={null}>
                    <Options
                        modelList={modelList}
                        collapsableList={collapsableList}
                        sceneRef={sceneRef}
                        modelMaterialArray={modelMaterialArray}
                        chosenModel={chosenModel}
                        chosenModelRef={chosenModelRef}
                        inWireframeMode={inWireframeMode}
                        setModelList={setModelList}
                        setCollapsableList={setCollapsableList}
                        setChosenModel={setChosenModel}
                        setInWireframeMode={setInWireframeMode}
                    />
                </Suspense>
                <ModelList
                    modelList={modelList}
                    collapsableList={collapsableList}
                    chosenModel={chosenModel}
                    chosenModelRef={chosenModelRef}
                    sceneRef={sceneRef}
                    dragModelRef={dragModelRef}
                    dragModelParentRef={dragModelParentRef}
                    setChosenModel={setChosenModel}
                    setCollapsableList={setCollapsableList}
                    setRefresh={setRefresh}
                />
                <TransformEditor
                    chosenModel={chosenModel}
                    chosenModelRef={chosenModelRef}
                    setChosenModel={setChosenModel}
                />
            </span>
            <span className="relative w-4/5 h-full">
                <Leva
                    oneLineLabels
                    collapsed={true}
                />
                <TransformModeOptions
                    chosenModel={chosenModel}
                    transformMode={transformMode}
                    inWireframeMode={inWireframeMode}
                    setInWireframeMode={setInWireframeMode}
                    setTransformMode={setTransformMode}
                />
                <Canvas shadows
                >
                    <Helper />
                    <OrbitControls makeDefault enableDamping={false} />
                    <Light />
                    {/* <Suspense fallback={null}>
                        <Model
                            modelList={modelList}
                            collapsableList={collapsableList}
                            setModelList={setModelList}
                            setCollapsableList={setCollapsableList}
                        />
                    </Suspense> */}
                    <Transform
                        mode={transformMode}
                        chosenModel={chosenModel}
                        chosenModelRef={chosenModelRef}
                        setChosenModel={setChosenModel}
                        setRefresh={setRefresh}
                    />
                    <RenderModels
                        models={modelList}
                        chosenModel={chosenModel}
                        inWireframeMode={inWireframeMode}
                        chosenModelRef={chosenModelRef}
                        modelMaterialArray={modelMaterialArray}
                        sceneRef={sceneRef}
                        setChosenModel={setChosenModel}
                    />
                    <SceneRef
                        sceneRef={sceneRef}
                    />
                </Canvas>
            </span>
        </div>
    )
}