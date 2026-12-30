<template>
  <div class="learning_page no_select">
    <header class="page_header">
      <div class="header_actions">
        <el-button type="primary" @click="openFileInput">导入图片</el-button>
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          style="display: none"
          @change="handleFileChange"
        />
        <el-button type="primary" @click="handleFileSave">导出图片</el-button>
      </div>
    </header>

    <main class="workspace">
      <section class="preview_panel panel_surface">

        <div class="preview_grid">
          <article class="media_card">
            <div class="card_header">
              <h3>原图</h3>
              <span class="color_mark original"></span>
            </div>
            <div class="canvas_shell">
              <canvas ref="canvasRoot" class="img_canvas" width="500" height="500"></canvas>
              <div class="bar_wrap_container">
                    <div class="flex_row">
                         <label>{{pixelState.maxRootLabel}}</label>
                         <div class="bar_wrap" :style="barStyleRoot"></div>
                         <label>{{pixelState.minRootLabel}}</label>
                    </div>
              </div>
            </div>
          </article>

          <article class="media_card">
            <div class="card_header">
              <h3>结果图</h3>
              <span class="color_mark result"></span>
            </div>
            <div class="canvas_shell">
              <canvas ref="canvasChange" class="img_canvas" width="500" height="500"></canvas>
                      <div class="bar_wrap_container">
                      <div class="flex_row">
                         <label>{{pixelState.maxChangeLabel}}</label>
                         <div class="bar_wrap" :style="barStyleChange"></div>
                         <label>{{pixelState.minChangeLabel}}</label>
                    </div>
              </div>
            </div>
          </article>
        </div>

        <div class="analysis_section">
          <el-tabs v-model="activeAnalysisTab" class="analysis_tabs">
            <el-tab-pane label="直方图" name="histogram" lazy>
              <div class="analysis_grid">
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark original"></span>
                      <span>原图</span>
                    </div>
                    <el-select
                      v-model="rootChannel"
                      :class="['channel_select', `channel_select_${rootChannel}`]"
                      popper-class="channel_select_dropdown"
                      size="small" @change="handleChangeRoot"
                    >
                      <el-option class="channel_option channel_option_r" label="R" value="r" />
                      <el-option class="channel_option channel_option_g" label="G" value="g" />
                      <el-option class="channel_option channel_option_b" label="B" value="b" />
                    </el-select>
                  </div>
                  <HistogramChart
                    :image-datas="imageDatasRoot"
                  />
                </article>
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark result"></span>
                      <span>结果图</span>
                    </div>
                    <el-select
                      v-model="changeChannel"
                      :class="['channel_select', `channel_select_${changeChannel}`]"
                      popper-class="channel_select_dropdown"
                      size="small" @change="handleChangeChange"
                    >
                      <el-option class="channel_option channel_option_r" label="R" value="r" />
                      <el-option class="channel_option channel_option_g" label="G" value="g" />
                      <el-option class="channel_option channel_option_b" label="B" value="b" />
                    </el-select>
                  </div>
                  <HistogramChart
                    :image-datas="imageDatasChange"
                  />
                </article>
              </div>
            </el-tab-pane>

            <el-tab-pane label="残差图" name="residual" lazy>
              <div class="analysis_grid">
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark original"></span>
                      <span>原图</span>
                    </div>
                    <el-select
                      v-model="residualRootChannel"
                      :class="['channel_select', `channel_select_${residualRootChannel}`]"
                      popper-class="channel_select_dropdown"
                      size="small"
                    >
                      <el-option class="channel_option channel_option_r" label="R" value="r" />
                      <el-option class="channel_option channel_option_g" label="G" value="g" />
                      <el-option class="channel_option channel_option_b" label="B" value="b" />
                    </el-select>
                  </div>
                  <ResidualCanvas style="margin: 0.5rem;"
                    static-black
                  />
                </article>
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark result"></span>
                      <span>结果图</span>
                    </div>
                    <el-select
                      v-model="residualChangeChannel"
                      :class="['channel_select', `channel_select_${residualChangeChannel}`]"
                      popper-class="channel_select_dropdown"
                      size="small"
                    >
                      <el-option class="channel_option channel_option_r" label="R" value="r" />
                      <el-option class="channel_option channel_option_g" label="G" value="g" />
                      <el-option class="channel_option channel_option_b" label="B" value="b" />
                    </el-select>
                  </div>
                  <ResidualCanvas style="margin: 0.5rem;"
                    :image-data="residualImageChange"
                  />
                </article>
              </div>
            </el-tab-pane>

            <el-tab-pane label="梯度与角点" name="gradient" lazy>
              <div class="analysis_grid">
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark original"></span>
                      <span>原图</span>
                    </div>
                  </div>
                  <ResidualCanvas
                    style="margin: 0.5rem;"
                    :image-data="gradientImageRoot"
                  />
                </article>
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark result"></span>
                      <span>结果图</span>
                    </div>
                    <div class="gradient_mode_control">
                      <el-select
                        v-model="gradientViewMode"
                        class="gradient_view_select"
                        size="small"
                        @change="handleGradientViewModeChange"
                      >
                        <el-option label="梯度" value="gradient" />
                        <el-option label="Harris" value="harris" />
                        <el-option label="Shi-Tomasi" value="shiTomasi" />
                      </el-select>
                      <template v-if="gradientViewMode === 'gradient'">
                        <el-select
                          v-model="gradientOperator"
                          class="gradient_operator_select"
                          size="small"
                          @change="handleGradientOperatorChange"
                        >
                          <el-option label="中心差分" value="central" />
                          <el-option label="Sobel" value="sobel" />
                        </el-select>
                        <span>NMS</span>
                        <el-switch
                          v-model="gradientNmsEnabled"
                          @change="handleGradientNmsChange"
                        />
                      </template>
                      <template v-else>
                        <label v-if="gradientViewMode === 'harris'" class="harris_parameter">
                          <span>k</span>
                          <el-input-number
                            v-model="harrisK"
                            :min="0.01"
                            :max="0.25"
                            :step="0.01"
                            :precision="2"
                            :controls="false"
                            size="small"
                          />
                        </label>
                        <label class="harris_parameter">
                          <span>阈值</span>
                          <el-input-number
                            v-model="cornerThresholdRatio"
                            :min="0.001"
                            :max="1"
                            :step="0.005"
                            :precision="3"
                            :controls="false"
                            size="small"
                          />
                        </label>
                      </template>
                    </div>
                  </div>
                  <ResidualCanvas
                    style="margin: 0.5rem;"
                    :image-data="gradientImageChange"
                  />
                </article>
              </div>
            </el-tab-pane>
            <el-tab-pane label="阈值与分割" name="segmentation" lazy>
              <div class="analysis_grid">
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark original"></span>
                      <span>原图</span>
                    </div>
                    <span v-if="segmentationMode === 'otsu'">
                      Otsu 阈值 {{ segmentationRoot?.threshold ?? '—' }}
                    </span>
                  </div>
                  <ResidualCanvas style="margin: 0.5rem;" :image-data="segmentationRoot?.imageData" />
                </article>
                <article class="analysis_card">
                  <div class="analysis_title">
                    <div class="analysis_name">
                      <span class="color_mark result"></span>
                      <span>结果图</span>
                    </div>
                    <div class="gradient_mode_control">
                      <el-select v-model="segmentationMode" size="small" style="width: 126px" aria-label="分割方法">
                        <el-option label="Otsu" value="otsu" />
                        <el-option label="自适应均值" value="adaptiveMean" />
                      </el-select>
                      <span v-if="segmentationMode === 'otsu'">阈值 {{ segmentationChange?.threshold ?? '—' }}</span>
                      <template v-else>
                        <el-select v-model="adaptiveBlockSize" size="small" style="width: 84px" aria-label="窗口尺寸">
                          <el-option v-for="size in [3, 7, 15, 31]" :key="size" :label="size + '×' + size" :value="size" />
                        </el-select>
                        <label class="harris_parameter">
                          <span>C</span>
                          <el-input-number v-model="adaptiveC" :min="-255" :max="255" :step="1"
                            :controls="false" size="small" aria-label="偏置 C" />
                        </label>
                      </template>
                    </div>
                  </div>
                  <div class="morphology_controls">
                    <el-select v-model="morphologyShape" size="small" style="width: 106px" aria-label="3×3 结构元素">
                      <el-option label="3×3 方形" value="square" />
                      <el-option label="3×3 十字" value="cross" />
                      <el-option label="3×3 竖线" value="vertical" />
                    </el-select>
                    <el-button-group>
                      <el-button size="small" :disabled="!segmentationChange" @click="applyMorphology('erode')">腐蚀</el-button>
                      <el-button size="small" :disabled="!segmentationChange" @click="applyMorphology('dilate')">膨胀</el-button>
                    </el-button-group>
                    <el-button-group class="morphology_composite">
                      <el-button size="small" :disabled="!segmentationChange" @click="applyMorphology('open')">开运算</el-button>
                      <el-button size="small" :disabled="!segmentationChange" @click="applyMorphology('close')">闭运算</el-button>
                    </el-button-group>
                    <el-button-group class="mask_views">
                      <el-button size="small" :disabled="!segmentationChange"
                        :type="maskView === 'components' ? 'primary' : 'default'" :aria-pressed="maskView === 'components'"
                        @click="maskView = maskView === 'components' ? 'mask' : 'components'">
                        连通域{{ componentResult ? ' ' + componentResult.count : '' }}
                      </el-button>
                      <el-button size="small" :disabled="!segmentationChange"
                        :type="maskView === 'contours' ? 'primary' : 'default'" :aria-pressed="maskView === 'contours'"
                        @click="maskView = maskView === 'contours' ? 'mask' : 'contours'">
                        轮廓{{ contours ? ' ' + contours.length : '' }}
                      </el-button>
                    </el-button-group>
                    <el-select v-if="maskView === 'components'" v-model="connectivity" class="connectivity_select"
                      size="small" aria-label="连通方式">
                      <el-option label="4 连通" :value="4" />
                      <el-option label="8 连通" :value="8" />
                    </el-select>
                    <div class="mask_actions">
                      <el-button size="small" :disabled="!segmentationChange"
                        :title="connectivity + ' 连通 · 删除单像素区域'" @click="removeIsolatedPixels">去孤立点</el-button>
                      <el-button class="reset_button" circle aria-label="复位掩膜" title="复位掩膜"
                        :disabled="!currentMask && maskView === 'mask'" @click="resetMask">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                        </svg>
                      </el-button>
                    </div>
                  </div>
                  <ResidualCanvas style="margin: 0.5rem;" :image-data="segmentationOutputView" :contours="contours" />
                </article>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>
      </section>

      <aside class="control_panel panel_surface">
        <div class="control_heading">
          <h2>参数调整</h2>
        </div>

        <div class="control_list">
          <article class="control_card">
            <div class="control_card_header">
              <h3>对比度</h3>
              <el-button class="reset_button" circle aria-label="复位" @click="resetContrast">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
              </el-button>
            </div>
            <div class="control_editor">
              <el-slider
                v-model="contrast"
                class="style_slider"
                :min="-5"
                :max="5"
                :step="0.001"
                @input="handleContrastInput"
              />
              <el-input-number
                v-model="contrast"
                :min="-5"
                :max="5"
                :step="0.1"
                :precision="3"
                controls-position="right"
                @change="handleContrastInput"
              />
            </div>
          </article>

          <article class="control_card">
            <div class="control_card_header">
              <h3>亮度</h3>
              <el-button class="reset_button" circle aria-label="复位" @click="resetBrightness">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
              </el-button>
            </div>
            <div class="control_editor">
              <el-slider
                v-model="brightness"
                class="style_slider"
                :min="-100"
                :max="100"
                :step="0.001"
                @input="handleBrightnessInput"
              />
              <el-input-number
                v-model="brightness"
                :min="-100"
                :max="100"
                :step="1"
                :precision="3"
                controls-position="right"
                @change="handleBrightnessInput"
              />
            </div>
          </article>

          <article class="control_card">
            <div class="control_card_header">
              <h3>伽马亮度</h3>
              <el-button class="reset_button" circle aria-label="复位" @click="resetGamma">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
              </el-button>
            </div>
            <div class="control_editor">
              <el-slider
                v-model="gamma"
                class="style_slider"
                :min="0.4"
                :max="2.5"
                :step="0.001"
                @input="handleGammaInput"
              />
              <el-input-number
                v-model="gamma"
                :min="0.4"
                :max="2.5"
                :step="0.1"
                :precision="3"
                controls-position="right"
                @change="handleGammaInput"
              />
            </div>
          </article>
          <article class="control_card">
             <div class="control_card_header">
              <h3>直方图均衡化</h3>
             </div>
             <div class="flex_row" style=" align-items: center; ">
                <el-switch
                v-model="histogramValue"
                active-color="#13ce66"
                inactive-color="#ff4949">
              </el-switch>
              <label class="hs_label">局部均衡</label>
              <el-button class="reset_button" style="margin-left: auto;" circle  @click="resetRender">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
                </el-button>
            </div>
            <el-button type="primary" @click="clickHistogramEqualize" style="margin-left: auto; display: flex;" >应用</el-button>
          </article>
           <article class="control_card flex_colum" style="gap:0.5rem">
              <div class="control_card_header">
              <h3>灰度处理</h3>
             </div>
             <div>
             <div>
              <div class="flex_row">
                <el-select v-model="greymodeValue">
                    <el-option label="灰度平均" value="1" />
                    <el-option label="加权平均" value="2" />
                </el-select>
                   <el-button class="reset_button" style="margin-left: auto;" circle  @click="resetRender">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
                </el-button>
                </div>
              <el-button type="primary" @click="clickGrayscaleProcessing" style="margin-top: 0.5rem; margin-left: auto; display: flex;" >应用</el-button>
              </div>
             </div>

           </article>
           <article class="control_card flex_colum" style="gap:0.5rem">
              <div class="control_card_header">
                <h3>噪声混合</h3>
             </div>
              <div class="flex_row">
                 <el-select v-model="noisemodeValue">
                    <el-option label="高斯噪声" value="1" />
                    <el-option label="椒盐噪声" value="2" />
                    <el-option label="散斑噪声" value="3" />
                </el-select>
                <el-button class="reset_button" style="margin-left: auto;" circle  @click="resetRender">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
                </el-button>
              </div>
               <el-button type="primary" @click="clickNoiseProcessing" style="margin-top: 0.5rem; margin-left: auto; display: flex;" >应用</el-button>
           </article>
            <article class="control_card flex_colum" style="gap:0.5rem">
              <div class="control_card_header">
                <h3>图像滤波</h3>
             </div>
              <div class="flex_row" style="gap:0.4rem;">
                 <el-select v-model="filtermodeValue">
                    <el-option label="均值滤波" value="1" />
                    <el-option label="高斯滤波" value="2" />
                    <el-option label="中值滤波" value="3" />
                    <el-option label="反锐化" value="4" />
                </el-select>
                  <el-select v-model="kernelmodeValue">
                    <el-option label="3" :value="3" />
                    <el-option label="5" :value="5" />
                    <el-option label="7" :value="7" />
                </el-select>
                <el-button class="reset_button" style="margin-left: auto;" circle  @click="resetRender">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 5v6h-6" />
                </svg>
                </el-button>
              </div>
               <el-button type="primary" @click="clickFilterProcessing" style="margin-top: 0.5rem; margin-left: auto; display: flex;" >应用</el-button>
           </article>
        </div>

      </aside>
    </main>
  </div>
</template>
<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { alg } from './algorithm.js'
import { Type_AffineTransform, Type_Gamma, stateMachine } from './stateMachine.js'
import { store } from './store.js'
import HistogramChart from './histogramchart.vue'
import ResidualCanvas from './residualcanvas.vue'

const PREVIEW_MAX_SIZE = 500
const greymodeValue = ref('1')
const noisemodeValue = ref('1')
const filtermodeValue = ref('1')
const kernelmodeValue = ref(3)
const activeAnalysisTab = ref('histogram')
const histogramValue = ref(false)
const fileInput = ref(null)
const canvasRoot = ref(null)
const canvasChange = ref(null)
const contrast = ref(1)
const brightness = ref(0)
const gamma = ref(1)
const rootChannel = ref('r')
const changeChannel = ref('r')
const residualRootChannel = ref('r')
const residualChangeChannel = ref('r')
const pixelState = reactive({
  minRoot: 0,
  maxRoot: 255,
  minRootLabel: 0,
  maxRootLabel: 255,
  minChange: 0,
  maxChange: 255,
  minChangeLabel: 0,
  maxChangeLabel: 255,
})
const imageDatasRoot = ref(new Array(256).fill(0))
const imageDatasChange = ref(new Array(256).fill(0))
const residualImageChange = ref(null)
const gradientImageRoot = ref(null)
const gradientImageChange = ref(null)
const segmentationMode = ref('otsu')
const adaptiveBlockSize = ref(3)
const adaptiveC = ref(0)
const segmentationRoot = ref(null)
const segmentationChange = ref(null)
const morphologyShape = ref('square')
const currentMask = ref(null)
const maskView = ref('mask')
const connectivity = ref(8)
const resetMask = () => {
  currentMask.value = null
  maskView.value = 'mask'
}
const labelCurrentMask = () => {
  const result = segmentationChange.value
  if (!result || activeAnalysisTab.value !== 'segmentation') return null
  const { mask, imageData } = result
  return alg.connectedComponents(currentMask.value ?? mask, imageData.width, imageData.height, connectivity.value)
}
const componentResult = computed(() => maskView.value === 'components' ? labelCurrentMask() : null)
const contours = computed(() => {
  const result = segmentationChange.value
  if (!result || maskView.value !== 'contours' || activeAnalysisTab.value !== 'segmentation') return null
  const { mask, imageData } = result
  return alg.traceContours(currentMask.value ?? mask, imageData.width, imageData.height)
})
const removeIsolatedPixels = () => {
  const result = componentResult.value ?? labelCurrentMask()
  if (!result?.isolatedPixels.length) return
  const mask = (currentMask.value ?? segmentationChange.value.mask).slice()
  for (const index of result.isolatedPixels) mask[index] = 0
  currentMask.value = mask
}
const applyMorphology = (operation) => {
  const result = segmentationChange.value
  if (!result) return
  const { mask, imageData } = result
  currentMask.value = alg.binaryMorphology(
    currentMask.value ?? mask, imageData.width, imageData.height, operation, morphologyShape.value
  )
}
const segmentationOutputView = computed(() => {
  const result = segmentationChange.value
  if (!result || activeAnalysisTab.value !== 'segmentation') return null
  if (componentResult.value) {
    return alg.componentLabelsToImageData(result.imageData, componentResult.value.labels)
  }
  return currentMask.value ? alg.maskToImageData(result.imageData, currentMask.value) : result.imageData
})
const gradientViewMode = ref('gradient')
const gradientNmsEnabled = ref(false)
const gradientOperator = ref('central')
const harrisK = ref(0.04)
const cornerThresholdRatio = ref(0.01)
let residualInputImage = null
let residualOutputImage = null

const cloneImageData = (imageData) => new ImageData(
  new Uint8ClampedArray(imageData.data),
  imageData.width,
  imageData.height
)

const createImageData = (image, width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

const drawImageData = (canvas, imageData) => {
  canvas.width = imageData.width
  canvas.height = imageData.height
  canvas.getContext('2d').putImageData(imageData, 0, 0)
}

const updateAlgorithmArgs = () => {
  alg.updateArgs({
    contrast: Number(contrast.value),
    brightness: Number(brightness.value),
    gamma: Number(gamma.value),
  })
}

const updateResidualImage = () => {
  if (!residualInputImage || !residualOutputImage) return
  residualImageChange.value = alg.residualPlot(
    residualInputImage,
    residualOutputImage,
    residualChangeChannel.value
  )
}

const setResidualSource = (inputImage, outputImage) => {
  residualInputImage = inputImage
  residualOutputImage = outputImage
}

const updateGradientImages = () => {
  if (!store.imageDataRoot || !store.imageDataResult) return
  const isCornerMode = gradientViewMode.value !== 'gradient'
  const createAnalysisImage = isCornerMode
    ? (imageData) => {
        const options = {
          thresholdRatio: Number(cornerThresholdRatio.value)
        }
        if (gradientViewMode.value === 'harris') {
          options.k = Number(harrisK.value)
          return alg.harrisCornerMap(imageData, options)
        }
        return alg.shiTomasiCornerMap(imageData, options)
      }
    : (imageData) => {
        const gradientMap = gradientNmsEnabled.value
          ? alg.gradientMapWithNMS
          : alg.gradientMap
        return gradientMap(imageData, gradientOperator.value)
      }
  if (!gradientImageRoot.value) {
    gradientImageRoot.value = createAnalysisImage(store.imageDataRoot)
  }
  gradientImageChange.value = createAnalysisImage(store.imageDataResult)
}

const invalidateGradientImages = () => {
  gradientImageRoot.value = null
  gradientImageChange.value = null
  if (activeAnalysisTab.value === 'gradient') updateGradientImages()
}

const handleGradientNmsChange = invalidateGradientImages
const handleGradientOperatorChange = invalidateGradientImages
const handleGradientViewModeChange = invalidateGradientImages

const updateMinMaxPixelValue = (isRoot, min, max) => {
  if (isRoot) {
    pixelState.minRoot = min
    pixelState.minRootLabel = min
    pixelState.maxRoot = max
    pixelState.maxRootLabel = max
  } else {
    pixelState.minChange = min
    pixelState.minChangeLabel = min
    pixelState.maxChange = max
    pixelState.maxChangeLabel = max
  }
}

const updateRenderState = (target, imageData, channel) => {
  if (!imageData) return
  const isRoot = target === imageDatasRoot
  const { histogram, min, max } = alg.getChannelStatistics(imageData, channel)
  target.value = histogram
  updateMinMaxPixelValue(isRoot, min, max)
}

const invalidateSegmentation = (resetRoot = false) => {
  if (resetRoot) segmentationRoot.value = null
  segmentationChange.value = null
  resetMask()
}

const refreshActiveAnalysis = (refreshRoot = false) => {
  if (activeAnalysisTab.value === 'histogram') {
    if (refreshRoot) {
      updateRenderState(imageDatasRoot, store.imageDataRoot, rootChannel.value)
    }
    updateRenderState(imageDatasChange, store.imageDataResult, changeChannel.value)
  } else if (activeAnalysisTab.value === 'residual') {
    updateResidualImage()
  } else if (activeAnalysisTab.value === 'gradient') {
    updateGradientImages()
  } else if (activeAnalysisTab.value === 'segmentation') {
    if (!store.imageDataRoot || !store.imageDataResult) return
    const segment = segmentationMode.value === 'otsu'
      ? alg.otsuSegmentation
      : image => alg.adaptiveMeanSegmentation(image, adaptiveBlockSize.value, adaptiveC.value ?? 0)
    if (!segmentationRoot.value) {
      segmentationRoot.value = segment(store.imageDataRoot)
    }
    if (!segmentationChange.value) {
      segmentationChange.value = segment(store.imageDataResult)
    }
  }
}

watch(activeAnalysisTab, () => refreshActiveAnalysis(true))
watch([segmentationMode, adaptiveBlockSize, adaptiveC], () => {
  invalidateSegmentation(true)
  if (activeAnalysisTab.value === 'segmentation') refreshActiveAnalysis(true)
})
watch(residualChangeChannel, () => {
  if (activeAnalysisTab.value === 'residual') updateResidualImage()
})
watch(harrisK, () => {
  if (gradientViewMode.value === 'harris') invalidateGradientImages()
})
watch(cornerThresholdRatio, () => {
  if (gradientViewMode.value !== 'gradient') invalidateGradientImages()
})

const barStyleRoot = computed(() => ({
  background: `linear-gradient(to top,
    rgb(${pixelState.minRoot},${pixelState.minRoot},${pixelState.minRoot}),
    rgb(${pixelState.maxRoot},${pixelState.maxRoot},${pixelState.maxRoot}))`
}))

const barStyleChange = computed(() => ({
  background: `linear-gradient(to top,
    rgb(${pixelState.minChange},${pixelState.minChange},${pixelState.minChange}),
    rgb(${pixelState.maxChange},${pixelState.maxChange},${pixelState.maxChange}))`
}))

const render = () => {
  if (!store.imageDataShot) return
  updateAlgorithmArgs()
  const imageData = alg.render(store.imageDataShot)
  store.imageDataResult = imageData
  invalidateSegmentation()
  drawImageData(canvasChange.value, imageData)
  setResidualSource(store.imageDataShot, imageData)
  refreshActiveAnalysis()
}

const resetRender = () => {
  if (!store.imageDataRoot) return
  store.operations = []
  store.imageDataShot = cloneImageData(store.imageDataRoot)
  render()
}

const processOneRender = (operation) => {
  if (!store.imageDataShot) return
  const inputImage = store.imageDataShot
  const committedImage = alg.applyOperation(inputImage, operation)
  store.operations.push({ ...operation })
  store.imageDataShot = committedImage
  updateAlgorithmArgs()
  const resultImage = alg.render(committedImage)
  store.imageDataResult = resultImage
  invalidateSegmentation()
  drawImageData(canvasChange.value, resultImage)
  setResidualSource(inputImage, committedImage)
  refreshActiveAnalysis()
}

const clickHistogramEqualize = () => {
  processOneRender({
    type: 'histogram',
    mode: histogramValue.value ? 'local' : 'global'
  })
}

const clickGrayscaleProcessing = () => {
  processOneRender({
    type: 'grayscale',
    mode: greymodeValue.value === '1' ? 'average' : 'weighted'
  })
}

const clickFilterProcessing = () => {
  const modes = { '1': 'mean', '2': 'gaussian', '3': 'median', '4': 'deSharp' }
  processOneRender({
    type: 'filter',
    mode: modes[filtermodeValue.value],
    kernelSize: Number(kernelmodeValue.value)
  })
}

const createNoiseSeed = () => {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0]
}

const clickNoiseProcessing = () => {
  const modes = { '1': 'gaussian', '2': 'saltPepper', '3': 'speckle' }
  processOneRender({
    type: 'noise',
    mode: modes[noisemodeValue.value],
    seed: createNoiseSeed()
  })
}

const handleChangeRoot = (value) => {
  updateRenderState(imageDatasRoot, store.imageDataRoot, value)
}

const handleChangeChange = (value) => {
  updateRenderState(imageDatasChange, store.imageDataResult, value)
}

const resetData = (fullImageData, previewImageData) => {
  store.sourceImageDataFull = fullImageData
  store.imageDataRoot = previewImageData
  store.imageDataShot = cloneImageData(previewImageData)
  store.imageDataResult = cloneImageData(previewImageData)
  invalidateSegmentation(true)
  store.operations = []
  gradientImageRoot.value = null
  gradientImageChange.value = null
  stateMachine.resetState()
  drawImageData(canvasRoot.value, store.imageDataRoot)
  drawImageData(canvasChange.value, store.imageDataResult)
  setResidualSource(store.imageDataShot, store.imageDataResult)
  refreshActiveAnalysis(true)
}

const openFileInput = () => {
  fileInput.value?.click()
}

const handleFileChange = (event) => {
  const file = event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (readerEvent) => {
    const img = new Image()
    img.onload = () => {
      const width = img.naturalWidth || img.width
      const height = img.naturalHeight || img.height
      const previewScale = Math.min(1, PREVIEW_MAX_SIZE / width, PREVIEW_MAX_SIZE / height)
      const previewWidth = Math.max(1, Math.round(width * previewScale))
      const previewHeight = Math.max(1, Math.round(height * previewScale))
      resetData(
        createImageData(img, width, height),
        createImageData(img, previewWidth, previewHeight)
      )
    }
    img.src = readerEvent.target.result
  }
  reader.readAsDataURL(file)
  event.target.value = ''
}

const handleFileSave = () => {
  if (!store.sourceImageDataFull) return
  updateAlgorithmArgs()
  const replaySource = cloneImageData(store.sourceImageDataFull)
  const committedImage = alg.applyOperations(replaySource, store.operations)
  const imageData = alg.render(committedImage)
  const canvas = document.createElement('canvas')
  canvas.width = imageData.width
  canvas.height = imageData.height
  canvas.getContext('2d').putImageData(imageData, 0, 0)
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `image_${Date.now()}.png`
    a.click()
    URL.revokeObjectURL(url)
  }, 'image/png')
}

const handleContrastInput = () => {
  stateMachine.pushState(Type_AffineTransform)
  render()
}

const handleBrightnessInput = () => {
  stateMachine.pushState(Type_AffineTransform)
  render()
}

const handleGammaInput = () => {
  stateMachine.pushState(Type_Gamma)
  render()
}

const resetContrast = () => {
  contrast.value = 1
  handleContrastInput()
}

const resetBrightness = () => {
  brightness.value = 0
  handleBrightnessInput()
}

const resetGamma = () => {
  gamma.value = 1
  handleGammaInput()
}

onMounted(() => {
  stateMachine.resetState()
})
</script>
<style>
.hs_label {
  margin-left: 0.5rem;
  font-size: 13px;
}
:root {
  color: #172033;
  background: #f3f6fb;
  font-family:
    Inter, "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", sans-serif;
  font-synthesis: none;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  min-width: 320px;
  min-height: 100vh;
  background:
    radial-gradient(circle at 12% 0%, rgba(64, 158, 255, 0.1), transparent 30%),
    #f3f6fb;
}

button,
input {
  font: inherit;
}

.learning_page {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page_header,
.workspace {
  width: 100%;
}

.page_header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 64px;
  padding: 0 24px;
  border-bottom: 1px solid #dfe6ef;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 1px 8px rgba(28, 47, 78, 0.04);
}

.page_header h1 {
  color: #162033;
  font-size: 19px;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.header_actions {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

.workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  align-items: stretch;
  gap: 0;
  overflow: hidden;
}

.panel_surface {
  background: #fff;
}

.preview_panel {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) minmax(190px, 0.58fr);
  gap: 16px;
  padding: 18px 20px;
  overflow: hidden;
  background: #f3f6fb;
}

.section_heading,
.control_heading,
.subsection_heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.bar_wrap_container {
  position: absolute;
  z-index: 10;
  bottom: 0.3rem;
  right: 1rem;
  width: 30px;
  height: 150px;
}
.bar_wrap_container label {
  display: block;
  color: white;
}
.bar_wrap_container .flex_row {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
}
.bar_wrap_container .bar_wrap {
  background-color: yellow;
  z-index: 11;
  width:30px;
  height: 100px;
}
.section_heading h2,
.control_heading h2,
.subsection_heading h2 {
  color: #1d2939;
  font-size: 16px;
  line-height: 1.3;
}

.preview_grid,
.analysis_grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  min-height: 0;
}

.preview_grid {
  margin-top: 0;
}

.media_card,
.analysis_card {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid #e7ecf3;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 6px 18px rgba(28, 47, 78, 0.05);
}

.media_card,
.analysis_card {
  display: flex;
  flex-direction: column;
}

.card_header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid #e7ecf3;
  background: #fff;
}

.card_header h3 {
  color: #253149;
  font-size: 14px;
}

.color_mark {
  display: inline-block;
  width: 9px;
  height: 9px;
  flex: 0 0 9px;
  border-radius: 50%;
}

.color_mark.original {
  background: #8795a9;
  box-shadow: 0 0 0 4px rgba(135, 149, 169, 0.13);
}

.color_mark.result {
  background: #409eff;
  box-shadow: 0 0 0 4px rgba(64, 158, 255, 0.13);
}

.canvas_shell {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background:
    linear-gradient(45deg, #1c2430 25%, transparent 25%),
    linear-gradient(-45deg, #1c2430 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #1c2430 75%),
    linear-gradient(-45deg, transparent 75%, #1c2430 75%),
    #151b24;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  background-size: 16px 16px;
}

.img_canvas {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 100%;
  aspect-ratio: 1;
  background: transparent;
}

.analysis_section {
  min-height: 0;
  display: flex;
  margin-top: 0;
  padding-top: 14px;
  flex-direction: column;
  border-top: 1px solid #e9eef5;
}

.analysis_tabs {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.analysis_tabs > .el-tabs__header {
  flex: 0 0 auto;
  margin: 0 0 10px;
}

.analysis_tabs > .el-tabs__header .el-tabs__item {
  height: 34px;
  padding: 0 18px;
  color: #6b778c;
  font-size: 14px;
  font-weight: 650;
}

.analysis_tabs > .el-tabs__header .el-tabs__item.is-active {
  color: #409eff;
}

.analysis_tabs > .el-tabs__header .el-tabs__active-bar {
  height: 2px;
  border-radius: 2px;
}

.analysis_tabs > .el-tabs__content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.analysis_tabs .el-tab-pane,
.analysis_grid {
  height: 100%;
}

.analysis_title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  gap: 12px;
  padding: 8px 12px 0;
  color: #46536a;
  font-size: 13px;
  font-weight: 650;
}

.analysis_name {
  display: flex;
  align-items: center;
  gap: 9px;
}

.gradient_mode_control {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
}

.morphology_controls {
  display: grid;
  grid-template-columns: auto auto auto;
  justify-content: end;
  align-items: center;
  gap: 4px 8px;
  padding: 4px 12px 0;
}

.morphology_controls .el-button-group {
  display: flex;
}

.morphology_controls .el-button-group .el-button {
  flex: 1;
}

.morphology_composite {
  grid-column: 2;
  grid-row: 2;
}

.mask_views {
  grid-column: 1;
  grid-row: 2;
}

.connectivity_select {
  grid-column: 3;
  grid-row: 2;
  width: 92px;
}

.mask_actions {
  grid-column: 3;
  grid-row: 1;
  display: flex;
  align-items: center;
  gap: 4px;
}

.mask_actions .reset_button {
  margin-left: 0;
}

.gradient_view_select {
  width: 112px;
}

.gradient_operator_select {
  width: 104px;
}

.harris_parameter {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #526078;
  font-weight: 600;
}

.harris_parameter .el-input-number {
  width: 76px;
}

.channel_select {
  width: 72px;
}

.channel_select .el-select__wrapper {
  min-height: 28px;
  border-radius: 8px;
  background: #f7f9fc;
  box-shadow: 0 0 0 1px #e0e6ef inset;
  transition: box-shadow 0.2s ease, background 0.2s ease;
}

.channel_select .el-select__wrapper:hover,
.channel_select .el-select__wrapper.is-focused {
  background: #fff;
  box-shadow: 0 0 0 1px #409eff inset;
}

.channel_select .el-select__selected-item {
  font-weight: 700;
  text-align: center;
}

.channel_select_r .el-select__selected-item {
  color: #e5484d;
}

.channel_select_g .el-select__selected-item {
  color: #2f9e62;
}

.channel_select_b .el-select__selected-item {
  color: #3578e5;
}

.channel_select_dropdown .el-select-dropdown__item {
  height: 30px;
  padding: 0 12px;
  line-height: 30px;
  font-weight: 700;
  text-align: center;
}

.channel_select_dropdown .channel_option_r {
  color: #e5484d;
}

.channel_select_dropdown .channel_option_g {
  color: #2f9e62;
}

.channel_select_dropdown .channel_option_b {
  color: #3578e5;
}

.channel_select_dropdown .el-select-dropdown__item.is-selected {
  background: #edf5ff;
}

.control_panel {
  position: sticky;
  top: 0;
  align-self: start;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 22px 20px;
  overflow-y: auto;
  border-left: 1px solid #dfe6ef;
}

.control_heading {
  padding-bottom: 18px;
  border-bottom: 1px solid #e9eef5;
}

.control_list {
  display: flex;
  margin-top: 18px;
  flex-direction: column;
  gap: 14px;
}

.control_card {
  padding: 15px;
  border: 1px solid #e7ecf3;
  border-radius: 13px;
  background: #fafcff;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.control_card:focus-within,
.control_card:hover {
  border-color: #cfe3fb;
  box-shadow: 0 8px 20px rgba(64, 158, 255, 0.08);
}

.control_card_header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.control_card_header h3 {
  color: #27344b;
  font-size: 14px;
}

.reset_button.el-button {
  width: 28px;
  height: 28px;
  padding: 0;
  border-color: transparent;
  color: #7e8ba0;
  background: transparent;
}

.reset_button.el-button:hover,
.reset_button.el-button:focus-visible {
  border-color: #cfe3fb;
  color: #409eff;
  background: #edf6ff;
}

.reset_button svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.control_editor {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 112px;
  align-items: center;
  gap: 15px;
  margin-top: 13px;
}

.style_slider {
  width: 100%;
}

.style_slider:hover {
  cursor: pointer;
}

.control_editor .el-input-number {
  width: 112px;
}

.no_select {
  user-select: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
}

.control_editor input {
  user-select: text;
  -webkit-user-select: text;
}

@media (max-width: 1260px) {
  .workspace {
    grid-template-columns: 1fr;
  }

  .control_panel {
    position: static;
    min-height: auto;
    border-top: 1px solid #dfe6ef;
    border-left: 0;
  }

  .control_list {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .page_header {
    min-height: 58px;
    padding: 0 14px;
  }

  .header_actions {
    width: 100%;
    justify-content: space-between;
  }

  .preview_grid,
  .analysis_grid,
  .control_list {
    grid-template-columns: 1fr;
  }

  .preview_panel,
  .control_panel {
    padding: 16px;
  }
}

@media (max-width: 460px) {
  .header_actions {
    justify-content: flex-end;
  }

  .control_editor {
    grid-template-columns: 1fr;
  }

  .control_editor .el-input-number {
    width: 100%;
  }
}
</style>
