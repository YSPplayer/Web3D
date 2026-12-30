import { Type_AffineTransform, Type_Gamma, stateMachine } from './stateMachine.js'
import { util } from './util.js'

const algargs = {
    contrast:0,//对比度
    brightness:0,//亮度
    gamma:0//伽马亮度
}
const channelOffsets = { r: 0, g: 1, b: 2 }
const sobelKernelX = [
    -1, 0, 1,
    -2, 0, 2,
    -1, 0, 1
]
const sobelKernelY = [
    -1, -2, -1,
     0,  0,  0,
     1,  2,  1
]
const gaussianKernel3x3 = [
    1, 2, 1,
    2, 4, 2,
    1, 2, 1
]
const gaussianKernel3x3Weight = 16
const alg = {
   funcMap : new Map(),
   processFunc(color,func,...args) {
        color.r = util.clamp(func(color.r,...args),0,255)
        color.g = util.clamp(func(color.g,...args),0,255)
        color.b = util.clamp(func(color.b,...args),0,255)
        color.a = util.clamp(color.a,0,255)
   },
   processAll(imageData) {
        const { width, height, data } = imageData //data = [r,g,b,a]
        const outData = new Uint8ClampedArray(width * height * 4) //输出像素
        const states = stateMachine.getState()
        for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const index = (y * width + x) * 4
            const r = data[index]
            const g = data[index + 1]
            const b = data[index + 2]
            const a = data[index + 3]
            const color = {r:r,g:g,b:b,a:a}
            for(let i = 0; i < states.length; ++i) {
                const state = states[i]
                const func = alg.funcMap.get(state)
                if(state === Type_AffineTransform) 
                    alg.processFunc(color,func,algargs.contrast,algargs.brightness)
                else if(state === Type_Gamma)
                    alg.processFunc(color,func,algargs.gamma)
            }
            outData[index] = color.r
            outData[index + 1] = color.g
            outData[index + 2] = color.b
            outData[index + 3] = color.a
        }
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 全部更新当前的状态参数
     * @param {Json} args 
     */
    updateArgs(args) {
        algargs.contrast = args.contrast,
        algargs.brightness = args.brightness,
        algargs.gamma = args.gamma
    },
    /**
     * 获取当前图像的直方图统计数据
     * @param {any} imageData 
     * @returns 
     */
    getHistogramData(imageData, channel = null) {
        if (channel !== null) {
            return { [channel]: alg.getChannelStatistics(imageData, channel).histogram }
        }
        const result = {
            r: new Array(256).fill(0),
            g: new Array(256).fill(0),
            b: new Array(256).fill(0)
        }
        const { data } = imageData
        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue
            result.r[data[i]]++
            result.g[data[i + 1]]++
            result.b[data[i + 2]]++
        }
        return result
    },
    /**
     * 单次遍历统计一个通道的直方图和像素范围
     * @param {ImageData} imageData
     * @param {'r'|'g'|'b'} channel
     */
    getChannelStatistics(imageData, channel) {
        const offset = channelOffsets[channel]
        if (offset === undefined) throw new RangeError(`Unsupported channel: ${channel}`)
        const histogram = new Array(256).fill(0)
        const { data } = imageData
        let min = 255
        let max = 0
        let pixelCount = 0
        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue
            const value = data[i + offset]
            histogram[value]++
            min = Math.min(min, value)
            max = Math.max(max, value)
            pixelCount++
        }
        return {
            histogram,
            min: pixelCount === 0 ? 0 : min,
            max: pixelCount === 0 ? 0 : max
        }
    },
    /**
     * 局部直方图均衡化
     * @param {any} imageData 
     */
    limitHistogram(imageData) {
        const { width, height, data } = imageData
        //最多8 * 8 防止图像宽度小于8
        const tilesX = Math.min(8, width)
        const tilesY = Math.min(8, height)
        // 每个元素保存当前区域的 R、G、B 三张 LUT，创建初始的局部直方图存储数组
        const tileLuts = Array.from(
            { length: tilesY },
            () => new Array(tilesX)
        )
        /*
            统计每一个区域的直方图，并生成对应的LUT
        */
       for(let ty = 0; ty < tilesY; ty ++) {
            //获取到当前的Y方向起始位置
            const y0 =  Math.floor(ty * (height / tilesY))
            //获取当前的Y方向结尾位置
            const y1 = Math.floor((ty + 1) * (height / tilesY))
            for (let tx = 0; tx < tilesX; tx++) {
                //获取到当前的X方向起始位置
                const x0 = Math.floor(tx * (width / tilesX))
                //获取到当前的X方向结尾位置
                const x1 = Math.floor((tx + 1) * (width / tilesX))
                const histR = new Uint32Array(256)
                const histG = new Uint32Array(256)
                const histB = new Uint32Array(256)
                //获取到像素数量
                let pixelCount = 0
                for(let y = y0; y < y1; y++) {
                    for(let x = x0; x < x1; x++) {
                        const index = (y * width + x) * 4
                        const alpha = data[index + 3]
                        //不让透明背景影响直方图
                        if(alpha === 0) continue
                        histR[data[index]]++
                        histG[data[index + 1]]++
                        histB[data[index + 2]]++
                        pixelCount++
                    }
                }
                //设置当前空间块的局部全局直方图
                tileLuts[ty][tx] = {
                    r: util.createEqualizeLut(histR, pixelCount),
                    g: util.createEqualizeLut(histG, pixelCount),
                    b: util.createEqualizeLut(histB, pixelCount)
                }
            }

       }
       const outData = new Uint8ClampedArray(data.length)
       /*
        阶段二，进行线性插值
       */
       for(let y = 0; y < height; y++) {
          //把图像坐标转为相对于当前点像素的中心块的坐标，方便计算权重
          const gridY = ((y + 0.5) * tilesY / height) - 0.5
          let ty0
          let ty1
          let fy
          if (gridY <= 0) {
            ty0 = 0
            ty1 = 0
            fy = 0
          } else if (gridY >= tilesY - 1) {
            ty0 = tilesY - 1
            ty1 = tilesY - 1
            fy = 0
          } else {
            ty0 = Math.floor(gridY)
            ty1 = ty0 + 1
            fy = gridY - ty0
          }
          for (let x = 0; x < width; x++) {
            const index = (y * width + x) * 4
            const alpha = data[index + 3]
            //透明像素保持不变
            if (alpha === 0) { //先初始化输出像素中的值
                outData[index] = data[index]
                outData[index + 1] = data[index + 1]
                outData[index + 2] = data[index + 2]
                outData[index + 3] = alpha
                continue
            }
            //X方向映射坐标
            const gridX = ((x + 0.5) * tilesX / width) - 0.5    
            let tx0
            let tx1
            let fx
            //获取到fy和fx
            if (gridX <= 0) {
                tx0 = 0
                tx1 = 0
                fx = 0
            } else if (gridX >= tilesX - 1) {
                tx0 = tilesX - 1
                tx1 = tilesX - 1
                fx = 0
            } else {
                tx0 = Math.floor(gridX)
                tx1 = tx0 + 1
                fx = gridX - tx0
            }
            //获取到上下左右四个部分的lut查询表
            const lut00 = tileLuts[ty0][tx0]
            const lut10 = tileLuts[ty0][tx1]
            const lut01 = tileLuts[ty1][tx0]
            const lut11 = tileLuts[ty1][tx1]
            //获取到要查询表的对象索引
            const r = data[index]
            const g = data[index + 1]
            const b = data[index + 2]
            //双线性插值
            outData[index] = util.bilinear(
                lut00.r[r],
                lut10.r[r],
                lut01.r[r],
                lut11.r[r],
                fx,
                fy
            )
            outData[index + 1] = util.bilinear(
                lut00.g[g],
                lut10.g[g],
                lut01.g[g],
                lut11.g[g],
                fx,
                fy
            )
            outData[index + 2] = util.bilinear(
                lut00.b[b],
                lut10.b[b],
                lut01.b[b],
                lut11.b[b],
                fx,
                fy
            )
            outData[index + 3] = alpha
          }
       }
       return new ImageData(outData, width, height)
    },
    /**
     * 全局直方图均衡化
     * @param {any} imageData 
     * @returns 
     */
    histogram(imageData) {
        const { width, height, data } = imageData //data = [r,g,b,a]
        const { r: histR, g: histG, b: histB } = alg.getHistogramData(imageData)
        const outData = new Uint8ClampedArray(width * height * 4) //输出像素
        //计算CDF统一查表
        const mapR = new Uint8Array(256)
        const mapG = new Uint8Array(256)
        const mapB = new Uint8Array(256)
        const total = width * height
        let cdfR = 0, cdfG = 0, cdfB = 0
        for(let i = 0; i < 256; ++i) {
             //计算求和
             cdfR += histR[i]
             cdfG += histG[i]
             cdfB += histB[i]
             //CDF统一查表
             mapR[i] = util.clamp(Math.round(cdfR / total * 255),0,255)
             mapG[i] = util.clamp(Math.round(cdfG / total * 255),0,255)
             mapB[i] = util.clamp(Math.round(cdfB / total * 255),0,255)
             
        }
        const length = total * 4
        //直接赋值
        for (let i = 0; i < length; i += 4) {
            outData[i] = mapR[data[i]] 
            outData[i + 1] = mapG[data[i + 1]] 
            outData[i + 2] = mapB[data[i + 2]] 
            outData[i + 3] = data[i + 3] 
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 正态分布噪音
     * @param {any} imageData 
     */
    gaussianNoise(imageData, seed = Date.now()) {
        const { width, height, data } = imageData
        const length = width * height * 4
        const outData = new Uint8ClampedArray(length) //输出像素
        const random = util.createSeededRandom(seed)
        for (let i = 0; i < length; i += 4) {
            outData[i] = data[i] + util.gaussianRandom(0, 1, random)
            outData[i + 1] = data[i + 1] + util.gaussianRandom(0, 1, random)
            outData[i + 2] = data[i + 2] + util.gaussianRandom(0, 1, random)
            outData[i + 3] = data[i + 3] 
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 椒盐分布噪音
     * @param {any} imageData 
     */
    saltPepperNoise(imageData, seed = Date.now()) {
        const { width, height, data } = imageData
        const length = width * height * 4
        const p = 0.05 //约5%的像素受到污染
        const outData = new Uint8ClampedArray(length) //输出像素
        const random = util.createSeededRandom(seed)
        for (let i = 0; i < length; i += 4) {
            const r = random() //生成0-1之间的随机数
            if(r <  p / 2) { //2.5%的概率变成胡椒
                outData[i] = outData[i + 1] = outData[i + 2] = 0
            } else if(r <  p ) { //2.5%的概率变成盐
                outData[i] = outData[i + 1] = outData[i + 2] = 255
            } else {
                outData[i] = data[i]
                outData[i + 1] = data[i + 1]
                outData[i + 2] = data[i + 2]
            }
            outData[i + 3] = data[i + 3]
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 散斑噪音
     * @param {any} imageData 
     * @returns 
     */
    speckleNoise(imageData, seed = Date.now()) {
        const { width, height, data } = imageData
        const length = width * height * 4
        const outData = new Uint8ClampedArray(length)
        const random = util.createSeededRandom(seed)
        for (let i = 0; i < length; i += 4) {
            const noise = 1 + util.gaussianRandom(0, 0.1, random)
            outData[i]     = data[i] * noise
            outData[i + 1] = data[i + 1] * noise
            outData[i + 2] = data[i + 2] * noise
            outData[i + 3] = data[i + 3]
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 构建高斯滤波核
     * @param {number} kernelSize 
     * @param {number} sigma 
     */
    createGaussianKernel(kernelSize, sigma) {
        const kernel = new Float32Array(kernelSize * kernelSize)
        const center = Math.floor(kernelSize / 2)
        let sum = 0
        for (let y = 0; y < kernelSize; y++) {
            for (let x = 0; x < kernelSize; x++) {
                const dx = x - center
                const dy = y - center
                const value = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))
                kernel[y * kernelSize + x] = value
                sum += value
            }
        }
        // 归一化
        for (let i = 0; i < kernel.length; i++) {
            kernel[i] /= sum
        }
        return kernel
    },
    /**
     * 构建均值滤波核
     * @param {number} kernelSize 
     */
    createMeanKernel(kernelSize) {
        const length = kernelSize * kernelSize
        return new Float32Array(length).fill(1 / length)
    },
    
    /**
     * 通用滤波函数
     * @param {any} imageData 
     * @param {number} kernelSize 
     */
    commonFilter(imageData,kernel,kernelSize) {
        const { width, height, data } = imageData
        const outData = new Uint8ClampedArray(width * height * 4)
        const half = Math.floor(kernelSize / 2)
        for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
                let sumR = 0, sumG = 0, sumB = 0
                let weightSum = 0//实际使用的权重之和
                for (let ky = -half; ky <= half; ky++) {
                    for (let kx = -half; kx <= half; kx++) {
                        const ny = y + ky
                        const nx = x + kx
                        if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
                            const idx = (ny * width + nx) * 4
                            const w = kernel[(ky + half) * kernelSize + (kx + half)]
                            //权重相乘
                            sumR += data[idx] * w
                            sumG += data[idx + 1] * w
                            sumB += data[idx + 2] * w
                            weightSum += w
                        }
                    }
                }
                const index = (y * width + x) * 4
                outData[index]     = Math.round(sumR / weightSum)
                outData[index + 1] = Math.round(sumG / weightSum)
                outData[index + 2] = Math.round(sumB / weightSum)
                outData[index + 3] = data[index + 3]
            }
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 均值滤波
     * @param {any} imageData 
     * @param {number} kernelSize 
     */
    meanFilter(imageData, kernelSize)  {
        const kernel = alg.createMeanKernel(kernelSize)
        return alg.commonFilter(imageData, kernel, kernelSize)
    },
    /**
     * 高斯滤波
     * @param {any} imageData 
     * @param {number} kernelSize 
     * @returns 
     */
    gaussianFilter(imageData, kernelSize) {
        const kernel = alg.createGaussianKernel(kernelSize, 0.5)
        return alg.commonFilter(imageData, kernel, kernelSize)
    },
    /**
     * 计算亮度图梯度，供普通梯度图和 NMS 梯度图共用。
     * @param {ImageData} imageData
     * @param {boolean} keepComponents 是否保留 Gx、Gy
     * @param {'central'|'sobel'} operator 梯度算子
     */
    calculateGradientData(imageData, keepComponents = false, operator = 'central') {
        if (operator !== 'central' && operator !== 'sobel') {
            throw new RangeError(`Unsupported gradient operator: ${operator}`)
        }
        const { width, height, data } = imageData
        const pixelCount = width * height
        const magnitude = new Float32Array(pixelCount)
        const gxArr = keepComponents ? new Float32Array(pixelCount) : null
        const gyArr = keepComponents ? new Float32Array(pixelCount) : null
        const luminance = new Float32Array(pixelCount)
        const smoothedLuminance = new Float32Array(pixelCount)

        for (let i = 0; i < pixelCount; i++) {
            const index = i * 4
            luminance[i] = (
                data[index] * 0.299 +
                data[index + 1] * 0.587 +
                data[index + 2] * 0.114
            )
        }

        // 固定 3×3 Gaussian 入门核，使用复制边界并保持浮点精度。
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let sum = 0
                for (let ky = -1; ky <= 1; ky++) {
                    const sampleY = Math.max(0, Math.min(height - 1, y + ky))
                    for (let kx = -1; kx <= 1; kx++) {
                        const sampleX = Math.max(0, Math.min(width - 1, x + kx))
                        const kernelIndex = (ky + 1) * 3 + (kx + 1)
                        sum += (
                            luminance[sampleY * width + sampleX] *
                            gaussianKernel3x3[kernelIndex]
                        )
                    }
                }
                smoothedLuminance[y * width + x] = sum / gaussianKernel3x3Weight
            }
        }
        let maxMagnitude = 0

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let gx = 0
                let gy = 0
                if (operator === 'sobel') {
                    for (let ky = -1; ky <= 1; ky++) {
                        const sampleY = Math.max(0, Math.min(height - 1, y + ky))
                        for (let kx = -1; kx <= 1; kx++) {
                            const sampleX = Math.max(0, Math.min(width - 1, x + kx))
                            const kernelIndex = (ky + 1) * 3 + (kx + 1)
                            const sample = smoothedLuminance[sampleY * width + sampleX]
                            gx += sample * sobelKernelX[kernelIndex]
                            gy += sample * sobelKernelY[kernelIndex]
                        }
                    }
                } else {
                    const xL = Math.max(0, x - 1)
                    const xR = Math.min(width - 1, x + 1)
                    const yU = Math.max(0, y - 1)
                    const yD = Math.min(height - 1, y + 1)
                    gx = (
                        smoothedLuminance[y * width + xR] -
                        smoothedLuminance[y * width + xL]
                    )
                    gy = (
                        smoothedLuminance[yD * width + x] -
                        smoothedLuminance[yU * width + x]
                    )
                }
                const value = Math.sqrt(gx * gx + gy * gy)
                const index = y * width + x

                magnitude[index] = value
                if (keepComponents) {
                    gxArr[index] = gx
                    gyArr[index] = gy
                }
                if (value > maxMagnitude) maxMagnitude = value
            }
        }

        return { width, height, magnitude, gxArr, gyArr, maxMagnitude }
    },
    /**
     * 把flot3d位的梯度图转为u8可视化图
     * @param {*} magnitude 
     * @param {*} width 
     * @param {*} height 
     * @param {*} maxMagnitude 
     * @returns 
     */
    createGradientImageData(magnitude, width, height, maxMagnitude) {
        const outData = new Uint8ClampedArray(width * height * 4)
        for (let i = 0; i < magnitude.length; i++) {
            const value = maxMagnitude > 0 ? magnitude[i] / maxMagnitude * 255 : 0
            const index = i * 4
            outData[index] = value
            outData[index + 1] = value
            outData[index + 2] = value
            outData[index + 3] = 255
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 梯度图
     * @param {ImageData} imageData
     * @param {'central'|'sobel'} operator
     */
    gradientMap(imageData, operator = 'central') {
        const gradient = alg.calculateGradientData(imageData, false, operator)
        return alg.createGradientImageData(
            gradient.magnitude,
            gradient.width,
            gradient.height,
            gradient.maxMagnitude
        )
    },
    /**
     * NMS梯度图
     * @param {any} imageData
     * @param {'central'|'sobel'} operator
     */
    gradientMapWithNMS(imageData, operator = 'central') {
        const {
            width,
            height,
            magnitude,
            gxArr,
            gyArr
        } = alg.calculateGradientData(imageData, true, operator)
        const nmsArr = new Float32Array(width * height)
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const idx = y * width + x
                const m = magnitude[idx]
                if (m === 0) continue
                const gx = gxArr[idx]
                const gy = gyArr[idx]
                // 方向（度）
                let angle = Math.atan2(gy, gx) * 180 / Math.PI
                if (angle < 0) angle += 180
                // 量化到 4 个方向
                let dir
                if (angle < 22.5 || angle >= 157.5) dir = 0        // 0°
                else if (angle < 67.5) dir = 45                     // 45°
                else if (angle < 112.5) dir = 90                    // 90°
                else dir = 135                                      // 135°
                // 沿方向取左右邻居
                let left = 0, right = 0
                const xL = Math.max(0, x - 1)
                const xR = Math.min(width - 1, x + 1)
                const yU = Math.max(0, y - 1)
                const yD = Math.min(height - 1, y + 1)
                if (dir === 0) {
                    left = magnitude[y * width + xL]
                    right = magnitude[y * width + xR]
                } else if (dir === 45) {
                    left = magnitude[yU * width + xL]
                    right = magnitude[yD * width + xR]
                } else if (dir === 90) {
                    left = magnitude[yU * width + x]
                    right = magnitude[yD * width + x]
                } else {
                    left = magnitude[yD * width + xL]
                    right = magnitude[yU * width + xR]
                }
                // 一侧使用严格比较，避免相邻等高峰同时保留成双像素宽边缘。
                if (m >= left && m > right) {
                    nmsArr[idx] = m
                }
            }
        }
        let maxN = 0
        for (let i = 0; i < nmsArr.length; i++) {
            if (nmsArr[i] > maxN) maxN = nmsArr[i]
        }
        return alg.createGradientImageData(nmsArr, width, height, maxN)
    },
    /**
     * 计算基础角点响应。
     * Harris 使用 det(M) - k * trace(M)^2；
     * Shi-Tomasi 使用结构张量的最小特征值。
     * @param {ImageData} imageData
     * @param {'harris'|'shiTomasi'} method
     * @param {{k?: number, thresholdRatio?: number, nmsRadius?: number, minDistance?: number, maxCorners?: number}} options
     */
    calculateCornerPoints(imageData, method = 'harris', options = {}) {
        if (method !== 'harris' && method !== 'shiTomasi') {
            throw new RangeError(`Unsupported corner method: ${method}`)
        }
        const parsedK = Number(options.k)
        const parsedThresholdRatio = Number(options.thresholdRatio)
        const parsedNmsRadius = Number(options.nmsRadius)
        const parsedMinDistance = Number(options.minDistance)
        const parsedMaxCorners = Number(options.maxCorners)
        const k = Number.isFinite(parsedK)
            ? Math.max(0.01, Math.min(0.25, parsedK))
            : 0.04
        const thresholdRatio = Number.isFinite(parsedThresholdRatio)
            ? Math.max(0, Math.min(1, parsedThresholdRatio))
            : 0.01
        const nmsRadius = Number.isFinite(parsedNmsRadius)
            ? Math.max(1, Math.floor(parsedNmsRadius))
            : 1
        const minDistance = Number.isFinite(parsedMinDistance)
            ? Math.max(0, parsedMinDistance)
            : 5
        const maxCorners = Number.isFinite(parsedMaxCorners)
            ? Math.max(1, Math.floor(parsedMaxCorners))
            : 300
        const {
            width,
            height,
            gxArr,
            gyArr
        } = alg.calculateGradientData(imageData, true, 'sobel')
        const response = new Float32Array(width * height)
        let maxResponse = 0

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let sxx = 0
                let syy = 0
                let sxy = 0
                for (let ky = -1; ky <= 1; ky++) {
                    const sampleY = Math.max(0, Math.min(height - 1, y + ky))
                    for (let kx = -1; kx <= 1; kx++) {
                        const sampleX = Math.max(0, Math.min(width - 1, x + kx))
                        const sampleIndex = sampleY * width + sampleX
                        const kernelIndex = (ky + 1) * 3 + (kx + 1)
                        const weight = gaussianKernel3x3[kernelIndex] / gaussianKernel3x3Weight
                        const gx = gxArr[sampleIndex]
                        const gy = gyArr[sampleIndex]
                        sxx += weight * gx * gx
                        syy += weight * gy * gy
                        sxy += weight * gx * gy
                    }
                }
                const trace = sxx + syy
                let value = 0
                if (method === 'shiTomasi') {
                    const delta = Math.sqrt(
                        Math.max(0, (sxx - syy) * (sxx - syy) + 4 * sxy * sxy)
                    )
                    value = (trace - delta) / 2
                } else {
                    const determinant = sxx * syy - sxy * sxy
                    value = determinant - k * trace * trace
                }
                const index = y * width + x
                response[index] = value
                if (value > maxResponse) maxResponse = value
            }
        }

        if (maxResponse <= 0) {
            return {
                width,
                height,
                response,
                maxResponse,
                threshold: 0,
                corners: []
            }
        }

        const threshold = maxResponse * thresholdRatio
        const candidates = []
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const index = y * width + x
                const value = response[index]
                if (value <= threshold) continue
                let isLocalMaximum = true
                const minY = Math.max(0, y - nmsRadius)
                const maxY = Math.min(height - 1, y + nmsRadius)
                const minX = Math.max(0, x - nmsRadius)
                const maxX = Math.min(width - 1, x + nmsRadius)
                for (let ny = minY; ny <= maxY && isLocalMaximum; ny++) {
                    for (let nx = minX; nx <= maxX; nx++) {
                        const neighborIndex = ny * width + nx
                        if (neighborIndex === index) continue
                        const neighbor = response[neighborIndex]
                        if (
                            neighbor > value ||
                            (neighbor === value && neighborIndex < index)
                        ) {
                            isLocalMaximum = false
                            break
                        }
                    }
                }
                if (isLocalMaximum) candidates.push({ x, y, response: value })
            }
        }

        candidates.sort((a, b) => b.response - a.response)
        const corners = []
        const minDistanceSquared = minDistance * minDistance
        for (const candidate of candidates) {
            let isFarEnough = true
            for (const corner of corners) {
                const dx = candidate.x - corner.x
                const dy = candidate.y - corner.y
                if (dx * dx + dy * dy < minDistanceSquared) {
                    isFarEnough = false
                    break
                }
            }
            if (!isFarEnough) continue
            corners.push(candidate)
            if (corners.length >= maxCorners) break
        }

        return {
            width,
            height,
            response,
            maxResponse,
            threshold,
            corners
        }
    },
    /**
     * Harris 角点。
     * @param {ImageData} imageData
     * @param {object} options
     */
    calculateHarrisCorners(imageData, options = {}) {
        return alg.calculateCornerPoints(imageData, 'harris', options)
    },
    /**
     * Shi-Tomasi 角点（最小特征值法）。
     * @param {ImageData} imageData
     * @param {object} options
     */
    calculateShiTomasiCorners(imageData, options = {}) {
        return alg.calculateCornerPoints(imageData, 'shiTomasi', options)
    },
    /**
     * 在图像副本上绘制 Harris 角点，不修改算法输入。
     * @param {ImageData} imageData
     * @param {{x: number, y: number, response: number}[]} corners
     */
    drawCornerPoints(imageData, corners) {
        const { width, height, data } = imageData
        const outData = new Uint8ClampedArray(data)
        const setPixel = (x, y, r, g, b) => {
            if (x < 0 || x >= width || y < 0 || y >= height) return
            const index = (y * width + x) * 4
            outData[index] = r
            outData[index + 1] = g
            outData[index + 2] = b
            outData[index + 3] = 255
        }
        const radius = 3
        for (const corner of corners) {
            for (let offset = -radius - 1; offset <= radius + 1; offset++) {
                setPixel(corner.x + offset, corner.y, 24, 32, 45)
                setPixel(corner.x, corner.y + offset, 24, 32, 45)
            }
            for (let offset = -radius; offset <= radius; offset++) {
                setPixel(corner.x + offset, corner.y, 255, 64, 64)
                setPixel(corner.x, corner.y + offset, 255, 64, 64)
            }
        }
        return new ImageData(outData, width, height)
    },
    /**
     * Harris 角点可视化入口。
     * @param {ImageData} imageData
     * @param {object} options
     */
    harrisCornerMap(imageData, options = {}) {
        const result = alg.calculateHarrisCorners(imageData, options)
        return alg.drawCornerPoints(imageData, result.corners)
    },
    /**
     * Shi-Tomasi 角点可视化入口。
     * @param {ImageData} imageData
     * @param {object} options
     */
    shiTomasiCornerMap(imageData, options = {}) {
        const result = alg.calculateShiTomasiCorners(imageData, options)
        return alg.drawCornerPoints(imageData, result.corners)
    },
    /**
     * 获取残差图
     * @param {any} inputData
     * @param {any} outputData
     */
    residualPlot(inputData, outputData, channel = 'r') {
        const { width, height, data } = inputData
        if (width !== outputData.width || height !== outputData.height) {
            throw new RangeError('Residual images must have the same dimensions')
        }
        const offset = channelOffsets[channel]
        if (offset === undefined) throw new RangeError(`Unsupported channel: ${channel}`)
        const length = width * height * 4
        const odata = outputData.data
        const outData = new Uint8ClampedArray(length)
        const residualHistogram = new Uint32Array(256)
        let nonZeroCount = 0
        // 先统计当前通道的非零绝对残差分布。
        for (let i = 0; i < length; i += 4) {
            const residual = Math.abs(data[i + offset] - odata[i + offset])
            residualHistogram[residual]++
            if (residual !== 0) nonZeroCount++
        }
        // 使用非零残差的 P99，避免少量极端值把其余差异压成黑色。
        let percentile99 = 0
        if (nonZeroCount > 0) {
            const targetCount = Math.ceil(nonZeroCount * 0.99)
            let accumulatedCount = 0
            for (let residual = 1; residual < residualHistogram.length; residual++) {
                accumulatedCount += residualHistogram[residual]
                if (accumulatedCount >= targetCount) {
                    percentile99 = residual
                    break
                }
            }
        }
        // 至少以 0~8 作为显示范围，避免只有 1 个灰度级的差异被过度放大。
        const displayMax = Math.max(percentile99, 8)
        for (let i = 0; i < length; i += 4) {
            const residual = Math.abs(data[i + offset] - odata[i + offset])
            const value = Math.min(255, Math.round(residual / displayMax * 255))
            outData[i] = value
            outData[i + 1] = value
            outData[i + 2] = value
            outData[i + 3] = 255
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 反锐化高通滤波 
     * @param {any} imageData 
     * @param {number} kernelSize 
     */
    deSharpFilter(imageData, kernelSize) {
        const kernelData = alg.gaussianFilter(imageData, kernelSize)
        const kdata = kernelData.data
        const { width, height, data } = imageData
        const length = width * height * 4
        const amount = 1.0
        const outData = new Uint8ClampedArray(length)
        for (let i = 0; i < length; i += 4)  {
            outData[i] = data[i] + amount * (data[i] - kdata[i])
            outData[i + 1] = data[i + 1] + amount * (data[i + 1] - kdata[i + 1])
            outData[i + 2] = data[i + 2] + amount * (data[i + 2] - kdata[i + 2])
            outData[i + 3] = data[i + 3]
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 中值滤波
     * @param {any} imageData 
     * @param {*} kernelSize 
     * @returns 
     */
    medianFilter(imageData, kernelSize) {
        const { width, height, data } = imageData
        const outData = new Uint8ClampedArray(width * height * 4)
        const half = Math.floor(kernelSize / 2)
        const total = kernelSize * kernelSize
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const rList = [], gList = [], bList = []
                for (let ky = -half; ky <= half; ky++) {
                    for (let kx = -half; kx <= half; kx++) {
                        const ny = y + ky
                        const nx = x + kx
                        if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
                            const idx = (ny * width + nx) * 4
                            rList.push(data[idx])
                            gList.push(data[idx + 1])
                            bList.push(data[idx + 2])
                        }
                    }
                }
                rList.sort((a, b) => a - b)
                gList.sort((a, b) => a - b)
                bList.sort((a, b) => a - b)
                const index = (y * width + x) * 4
                outData[index]     = rList[Math.floor(rList.length / 2)]
                outData[index + 1] = gList[Math.floor(gList.length / 2)]
                outData[index + 2] = bList[Math.floor(bList.length / 2)]
                outData[index + 3] = data[index + 3]
            }
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 灰度平均
     * @param {any} imageData 
     */
    grayAverage(imageData) {
        const { width, height, data } = imageData
        const length = width * height * 4
        const outData = new Uint8ClampedArray(length) //输出像素
        for (let i = 0; i < length; i += 4) {
            const averageValue = (data[i] + data[i + 1] +
            data[i + 2]) / 3.0
            outData[i] = averageValue
            outData[i + 1] = averageValue
            outData[i + 2] = averageValue
            outData[i + 3] = data[i + 3] 
        }
        return new ImageData(outData, width, height)
    },
    /**
     * 灰度加权平均
     * @param {any} imageData 
     */
    grayWeightedAverage(imageData) {
        const { width, height, data } = imageData
        const length = width * height * 4
        const outData = new Uint8ClampedArray(length) 
        for (let i = 0; i < length; i += 4) {
            const averageValue = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
            outData[i] = averageValue
            outData[i + 1] = averageValue
            outData[i + 2] = averageValue
            outData[i + 3] = data[i + 3] 
        }
        return new ImageData(outData, width, height)
    },
    /**
     * Otsu 全局阈值：低灰度组 <= t，高灰度组 > t。
     * 完全透明的像素不参与统计，无法分成两组时返回 null。
     */
    findOtsuThreshold(grayImage) {
        const { data } = grayImage
        const histogram = new Uint32Array(256)
        let count = 0
        let total = 0
        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue
            histogram[data[i]]++
            count++
            total += data[i]
        }

        let threshold = null
        let maxVariance = 0
        let count0 = 0
        let sum0 = 0
        for (let t = 0; t < 255; t++) {
            count0 += histogram[t]
            sum0 += t * histogram[t]
            const count1 = count - count0
            if (count0 === 0 || count1 === 0) continue

            const mean0 = sum0 / count0
            const mean1 = (total - sum0) / count1
            const variance = (count0 / count) * (count1 / count) * (mean0 - mean1) ** 2
            // 同分时保留最先遇到的阈值。
            if (variance > maxVariance) {
                maxVariance = variance
                threshold = t
            }
        }
        return threshold
    },
    otsuSegmentation(imageData) {
        const gray = alg.grayWeightedAverage(imageData)
        const threshold = alg.findOtsuThreshold(gray)
        const mask = new Uint8Array(gray.width * gray.height)
        for (let p = 0; p < mask.length; p++) {
            const i = p * 4
            if (threshold !== null && gray.data[i + 3] !== 0 && gray.data[i] > threshold) {
                mask[p] = 1
            }
        }
        return { threshold, mask, imageData: alg.maskToImageData(gray, mask) }
    },
    /**
     * 局部均值自适应阈值。边界只计算图内像素，完全透明的像素不参与均值。
     */
    adaptiveMeanSegmentation(imageData, blockSize = 3, c = 0) {
        if (!Number.isInteger(blockSize) || blockSize < 3 || blockSize % 2 === 0) {
            throw new RangeError('blockSize must be an odd integer >= 3')
        }
        if (!Number.isFinite(c)) throw new RangeError('C must be finite')
        const gray = alg.grayWeightedAverage(imageData)
        const { width, height, data } = gray
        const mask = new Uint8Array(width * height)
        const radius = Math.floor(blockSize / 2)

        // 积分图额外留一行一列零值，方便用四个角计算窗口的灰度和与有效像素数。
        const stride = width + 1
        const sums = new Float64Array(stride * (height + 1))
        const counts = new Uint32Array(sums.length)
        for (let y = 0; y < height; y++) {
            let rowSum = 0
            let rowCount = 0
            for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4
                if (data[i + 3] !== 0) {
                    rowSum += data[i]
                    rowCount++
                }
                const index = (y + 1) * stride + x + 1
                sums[index] = sums[index - stride] + rowSum
                counts[index] = counts[index - stride] + rowCount
            }
        }

        for (let y = 0; y < height; y++) {
            const top = Math.max(0, y - radius) * stride
            const bottom = Math.min(height, y + radius + 1) * stride
            for (let x = 0; x < width; x++) {
                const p = y * width + x
                if (data[p * 4 + 3] === 0) continue
                const left = Math.max(0, x - radius)
                const right = Math.min(width, x + radius + 1)
                const sum = sums[bottom + right] - sums[bottom + left]
                    - sums[top + right] + sums[top + left]
                const count = counts[bottom + right] - counts[bottom + left]
                    - counts[top + right] + counts[top + left]
                const threshold = sum / count - c
                mask[p] = data[p * 4] >= threshold ? 1 : 0
            }
        }
        return { mask, imageData: alg.maskToImageData(gray, mask) }
    },
    /**
     * 二值形态学，使用中心对称的 3×3 结构元素，图外按背景 0 处理。
     */
    binaryMorphology(mask, width, height, operation, shape = 'square') {
        if (operation === 'open' || operation === 'close') {
            const first = operation === 'open' ? 'erode' : 'dilate'
            const second = operation === 'open' ? 'dilate' : 'erode'
            const intermediate = alg.binaryMorphology(mask, width, height, first, shape)
            return alg.binaryMorphology(intermediate, width, height, second, shape)
        }
        if (operation !== 'erode' && operation !== 'dilate') {
            throw new RangeError('Unsupported morphology operation')
        }
        if (shape !== 'square' && shape !== 'cross' && shape !== 'vertical') {
            throw new RangeError('Unsupported structuring element')
        }
        if (mask.length !== width * height) throw new RangeError('Invalid mask size')

        const offsets = []
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (shape === 'cross' && dx !== 0 && dy !== 0) continue
                if (shape === 'vertical' && dx !== 0) continue
                offsets.push([dx, dy])
            }
        }

        const output = new Uint8Array(mask.length)
        const erode = operation === 'erode'
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let value = erode ? 1 : 0
                for (const [dx, dy] of offsets) {
                    const nx = x + dx
                    const ny = y + dy
                    const inside = nx >= 0 && nx < width && ny >= 0 && ny < height
                    const foreground = inside && mask[ny * width + nx] === 1
                    // 腐蚀遇到背景、膨胀遇到前景时即可确定结果。
                    if (erode && !foreground) {
                        value = 0
                        break
                    }
                    if (!erode && foreground) {
                        value = 1
                        break
                    }
                }
                output[y * width + x] = value
            }
        }
        return output
    },
    /**
     * 按行扫描二值掩膜，用广度优先搜索为每个连通区域分配编号。
     * 背景为 0，前景编号从 1 开始。
     */
    connectedComponents(mask, width, height, connectivity = 8) {
        if (connectivity !== 4 && connectivity !== 8) {
            throw new RangeError('Connectivity must be 4 or 8')
        }
        if (mask.length !== width * height) throw new RangeError('Invalid mask size')

        const labels = new Int32Array(mask.length)
        const queue = new Int32Array(mask.length)
        const isolatedPixels = []
        let count = 0
        for (let start = 0; start < mask.length; start++) {
            if (mask[start] !== 1 || labels[start] !== 0) continue
            count++
            let head = 0
            let tail = 0
            labels[start] = count
            queue[tail++] = start

            while (head < tail) {
                const index = queue[head++]
                const x = index % width
                const y = Math.floor(index / width)
                for (let dy = -1; dy <= 1; dy++) {
                    const ny = y + dy
                    if (ny < 0 || ny >= height) continue
                    for (let dx = -1; dx <= 1; dx++) {
                        if (connectivity === 4 && dx !== 0 && dy !== 0) continue
                        const nx = x + dx
                        if (nx < 0 || nx >= width) continue
                        const neighbor = ny * width + nx
                        if (mask[neighbor] !== 1 || labels[neighbor] !== 0) continue
                        // 入队时立即标记，避免同一个像素重复入队。
                        labels[neighbor] = count
                        queue[tail++] = neighbor
                    }
                }
            }
            // 每个像素只入队一次，搜索结束时 tail 就是当前区域的面积。
            if (tail === 1) isolatedPixels.push(start)
        }
        return { labels, count, isolatedPixels }
    },
    componentLabelsToImageData(imageData, labels) {
        const { width, height, data } = imageData
        const display = new ImageData(width, height)
        const colors = [
            [64, 158, 255], [255, 162, 53], [53, 204, 145], [237, 91, 140],
            [170, 121, 255], [255, 219, 78], [49, 210, 222], [255, 105, 67]
        ]
        for (let p = 0; p < labels.length; p++) {
            const i = p * 4
            const label = labels[p]
            if (label > 0) {
                const color = colors[(label - 1) % colors.length]
                display.data[i] = color[0]
                display.data[i + 1] = color[1]
                display.data[i + 2] = color[2]
            }
            display.data[i + 3] = data[i + 3]
        }
        return display
    },
    /**
     * 沿前景方格的暴露边追踪闭环。顶点使用画布网格坐标，
     * 像素 (x, y) 的左上角是 (x, y)，右下角是 (x+1, y+1)。
     */
    traceContours(mask, width, height) {
        if (mask.length !== width * height) throw new RangeError('Invalid mask size')
        const stride = width + 1
        const edges = []
        const outgoing = new Map()
        // 方向按顺时针编号：右、下、左、上。前景始终在行进方向右侧。
        const addEdge = (start, end, direction) => {
            const edge = { start, end, direction, used: false }
            edges.push(edge)
            if (!outgoing.has(start)) outgoing.set(start, [])
            outgoing.get(start).push(edge)
        }
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const p = y * width + x
                if (mask[p] !== 1) continue
                const tl = y * stride + x
                const tr = tl + 1
                const bl = tl + stride
                const br = bl + 1
                if (y === 0 || mask[p - width] === 0) addEdge(tl, tr, 0)
                if (x === width - 1 || mask[p + 1] === 0) addEdge(tr, br, 1)
                if (y === height - 1 || mask[p + width] === 0) addEdge(br, bl, 2)
                if (x === 0 || mask[p - 1] === 0) addEdge(bl, tl, 3)
            }
        }

        const contours = []
        for (const first of edges) {
            if (first.used) continue
            const points = []
            let twiceArea = 0
            let edge = first
            do {
                edge.used = true
                const x = edge.start % stride
                const y = Math.floor(edge.start / stride)
                points.push({ x, y })
                twiceArea += x * Math.floor(edge.end / stride) - y * (edge.end % stride)
                if (edge.end === first.start) break

                const next = outgoing.get(edge.end)
                // 对角接触时优先右转，分别绕过两个前景方格。
                const right = (edge.direction + 1) % 4
                edge = next.find(e => !e.used && e.direction === right) ?? next.find(e => !e.used)
            } while (edge)
            if (!edge) throw new Error('Unclosed contour')
            // y 向下时，顺时针外轮廓的有向面积为正。
            contours.push({ points, isHole: twiceArea < 0 })
        }
        return contours
    },
    maskToImageData(imageData, mask) {
        const { width, height, data } = imageData
        const display = new ImageData(width, height)
        for (let p = 0; p < mask.length; p++) {
            const i = p * 4
            const value = mask[p] * 255
            display.data[i] = display.data[i + 1] = display.data[i + 2] = value
            display.data[i + 3] = data[i + 3]
        }
        return display
    },
    /**
     * 执行一个可序列化的离散操作，供预览和全尺寸导出共同使用
     */
    applyOperation(imageData, operation) {
        const { type, mode, kernelSize, seed } = operation
        if (type === 'histogram') {
            return mode === 'local' ? alg.limitHistogram(imageData) : alg.histogram(imageData)
        }
        if (type === 'grayscale') {
            return mode === 'weighted' ? alg.grayWeightedAverage(imageData) : alg.grayAverage(imageData)
        }
        if (type === 'noise') {
            if (mode === 'gaussian') return alg.gaussianNoise(imageData, seed)
            if (mode === 'saltPepper') return alg.saltPepperNoise(imageData, seed)
            return alg.speckleNoise(imageData, seed)
        }
        if (type === 'filter') {
            if (mode === 'mean') return alg.meanFilter(imageData, kernelSize)
            if (mode === 'gaussian') return alg.gaussianFilter(imageData, kernelSize)
            if (mode === 'median') return alg.medianFilter(imageData, kernelSize)
            return alg.deSharpFilter(imageData, kernelSize)
        }
        throw new RangeError(`Unsupported operation: ${type}`)
    },
    applyOperations(imageData, operations) {
        return operations.reduce(
            (currentImage, operation) => alg.applyOperation(currentImage, operation),
            imageData
        )
    },
    /**
     * 更新当前的图像渲染
     */
    render(imageData) {
        return alg.processAll(imageData)
    },
    /**
     * 修改图像的亮度/对比度
     * @param {number} value 
     * @param {number} contrast 
     * @param {number} brightness 
     * @returns 
     */
    affineTransform(value,contrast,brightness) {
        return util.clamp(contrast * (value - 128) + 128 + brightness,0,255)
    },
    /**
     * 修改图像的伽马亮度
     * @param {number} value 
     * @param {number} gamma 
     * @returns 
     */
    gamma(value,gamma) {
        value = Math.pow(value / 255.0, gamma) * 255.0
        return util.clamp(value,0,255)
    }
}
alg.funcMap = new Map(
    [
        [Type_AffineTransform, alg.affineTransform],
        [Type_Gamma, alg.gamma],
    ]
)

export { alg }
