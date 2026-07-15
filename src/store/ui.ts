import { ref } from 'vue'

/** UI 级共享状态：用于从历史记录回填表达式到基础计算器。 */
export const pendingExpr = ref('')
