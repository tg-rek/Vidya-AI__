// ===================================================================================
// js/scheduler.js - Mathematical AI Scheduler v2.0
// Implements the exact formula: P = (U^Wu) × (I^Wi) × (M^Wm)
// ===================================================================================

// --- Mathematical Constants from the Paper ---
const SCHEDULING_CONSTANTS = {
    LAMBDA: 0.1, // λ - Urgency decay constant
    MAX_DAILY_HOURS: 10,
    STUDY_BLOCK_HOURS: 1,
    SHORT_BREAK_MINUTES: 10,
    WORKING_DAY_START: 9 // 9:00 AM
};

// --- AI Weight Configuration (Wu, Wi, Wm) ---
const AI_WEIGHTS = {
    URGENCY: 2.0,      // Wu
    IMPORTANCE: 1.5,   // Wi  
    MAGNITUDE: 0.5     // Wm
};

/**
 * Mathematical AI Scheduler implementing the exact formula from the paper
 * P = (U^Wu) × (I^Wi) × (M^Wm)
 */
export async function generateScheduleWithLLM(tasks, maxDailyHours) {
    try {
        console.time('MathematicalScheduling');
        
        // Validate input
        if (!tasks || !Array.isArray(tasks) || tasks.length === 0) {
            throw new Error('No tasks provided for scheduling');
        }

        // Apply the mathematical model
        const scheduledTasks = applyMathematicalModel(tasks);
        
        // Generate chronological schedule
        const schedule = generateChronologicalSchedule(scheduledTasks, maxDailyHours);
        
        console.timeEnd('MathematicalScheduling');
        return schedule;
        
    } catch (error) {
        console.error("Mathematical scheduler error:", error);
        return generateFallbackSchedule(tasks, maxDailyHours);
    }
}

/**
 * Core mathematical model implementation
 * Implements the exact formula: P = (U^Wu) × (I^Wi) × (M^Wm)
 */
function applyMathematicalModel(tasks) {
    return tasks.map(task => {
        // Calculate each component of the formula
        const U = calculateUrgency(task);        // Urgency component
        const I = calculateImportance(task);     // Importance component  
        const M = calculateMagnitude(task);      // Magnitude component
        
        // Apply the exact formula: P = (U^Wu) × (I^Wi) × (M^Wm)
        const P = Math.pow(U, AI_WEIGHTS.URGENCY) * 
                  Math.pow(I, AI_WEIGHTS.IMPORTANCE) * 
                  Math.pow(M, AI_WEIGHTS.MAGNITUDE);
        
        return {
            ...task,
            urgencyScore: U,
            importanceScore: I, 
            magnitudeScore: M,
            finalPriorityScore: P,
            // Store intermediate values for debugging/analytics
            mathematicalComponents: { U, I, M, Wu: AI_WEIGHTS.URGENCY, Wi: AI_WEIGHTS.IMPORTANCE, Wm: AI_WEIGHTS.MAGNITUDE }
        };
    }).sort((a, b) => b.finalPriorityScore - a.finalPriorityScore); // Sort by descending priority
}

/**
 * Equation (2): Urgency - Exponential Decay Model
 * U = e^(-λ × D)
 * Where λ = 0.1 and D = days remaining
 */
function calculateUrgency(task) {
    const now = new Date();
    now.setHours(0, 0, 0, 0); // Normalize to start of day
    
    const dueDate = new Date(task.dueDate);
    dueDate.setHours(23, 59, 59, 999); // Normalize to end of due day
    
    const daysRemaining = (dueDate - now) / (1000 * 60 * 60 * 24);
    
    if (daysRemaining < 0) {
        // Overdue tasks get maximum urgency (approaching infinity)
        return Number.MAX_SAFE_INTEGER;
    }
    
    // Apply exponential decay: U = e^(-λ × D)
    return Math.exp(-SCHEDULING_CONSTANTS.LAMBDA * daysRemaining);
}

/**
 * Importance Component
 * I = User Priority / 3 (normalized to 0-1 scale)
 */
function calculateImportance(task) {
    const priorityMap = {
        'High': 3,
        'Medium': 2, 
        'Low': 1
    };
    
    const rawPriority = priorityMap[task.priority] || 1;
    return rawPriority / 3; // Normalize to 0-1 range
}

/**
 * Magnitude Component - Logarithmic Scaling
 * M = ln(H + 1)
 * Where H is the estimated hours
 */
function calculateMagnitude(task) {
    return Math.log1p(task.hours); // ln(H + 1)
}

/**
 * Generate chronological schedule from mathematically prioritized tasks
 */
function generateChronologicalSchedule(prioritizedTasks, maxDailyHours) {
    let schedule = [];
    let currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);
    
    let dailyHoursUsed = 0;
    let currentTimeMinutes = SCHEDULING_CONSTANTS.WORKING_DAY_START * 60;
    let consecutiveBlocks = 0;
    
    // Decompose tasks into study blocks
    const studyBlocks = decomposeTasksIntoBlocks(prioritizedTasks);
    
    for (const block of studyBlocks) {
        // Check if we need to move to next day
        if (dailyHoursUsed >= maxDailyHours) {
            currentDate.setDate(currentDate.getDate() + 1);
            dailyHoursUsed = 0;
            currentTimeMinutes = SCHEDULING_CONSTANTS.WORKING_DAY_START * 60;
            consecutiveBlocks = 0;
        }
        
        // Add study block
        const startTime = formatTime(currentTimeMinutes);
        currentTimeMinutes += SCHEDULING_CONSTANTS.STUDY_BLOCK_HOURS * 60;
        const endTime = formatTime(currentTimeMinutes);
        
        schedule.push({
            date: formatDate(currentDate),
            time: `${startTime} - ${endTime}`,
            task: `${block.subject}: ${block.name}`,
            type: 'study',
            priorityScore: block.finalPriorityScore,
            originalTaskId: block.id
        });
        
        dailyHoursUsed += SCHEDULING_CONSTANTS.STUDY_BLOCK_HOURS;
        consecutiveBlocks++;
        
        // Add breaks based on consecutive blocks
        if (consecutiveBlocks % 2 === 0 && dailyHoursUsed < maxDailyHours) {
            const breakStart = formatTime(currentTimeMinutes);
            currentTimeMinutes += SCHEDULING_CONSTANTS.SHORT_BREAK_MINUTES;
            const breakEnd = formatTime(currentTimeMinutes);
            
            schedule.push({
                date: formatDate(currentDate),
                time: `${breakStart} - ${breakEnd}`,
                task: 'Short Break',
                type: 'break'
            });
        }
    }
    
    return schedule;
}

/**
 * Decompose tasks into 1-hour study blocks for scheduling
 */
function decomposeTasksIntoBlocks(tasks) {
    const blocks = [];
    
    for (const task of tasks) {
        const totalBlocks = Math.ceil(task.hours / SCHEDULING_CONSTANTS.STUDY_BLOCK_HOURS);
        
        for (let i = 0; i < totalBlocks; i++) {
            const blockHours = Math.min(SCHEDULING_CONSTANTS.STUDY_BLOCK_HOURS, 
                                      task.hours - (i * SCHEDULING_CONSTANTS.STUDY_BLOCK_HOURS));
            
            blocks.push({
                ...task,
                blockHours: blockHours,
                blockIndex: i,
                totalBlocks: totalBlocks,
                // Adjust score for partial blocks if needed
                finalPriorityScore: task.finalPriorityScore * (blockHours / SCHEDULING_CONSTANTS.STUDY_BLOCK_HOURS)
            });
        }
    }
    
    return blocks;
}

/**
 * Fallback scheduler for error recovery
 */
function generateFallbackSchedule(tasks, maxDailyHours) {
    console.warn('Using fallback scheduler');
    
    // Simple deadline-based sorting as fallback
    const fallbackTasks = [...tasks].sort((a, b) => {
        return new Date(a.dueDate) - new Date(b.dueDate);
    });
    
    return generateChronologicalSchedule(fallbackTasks, maxDailyHours);
}

// --- Utility Functions ---
function formatTime(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatDate(date) {
    return date.toISOString().split('T')[0];
}

/**
 * Debug function to log mathematical calculations
 */
export function debugMathematicalCalculation(task) {
    const U = calculateUrgency(task);
    const I = calculateImportance(task);
    const M = calculateMagnitude(task);
    const P = Math.pow(U, AI_WEIGHTS.URGENCY) * 
              Math.pow(I, AI_WEIGHTS.IMPORTANCE) * 
              Math.pow(M, AI_WEIGHTS.MAGNITUDE);
    
    console.log('Mathematical Debug for:', task.name);
    console.log(`U = e^(-${SCHEDULING_CONSTANTS.LAMBDA} × D) = ${U.toFixed(4)}`);
    console.log(`I = ${task.priority}/3 = ${I.toFixed(4)}`);
    console.log(`M = ln(${task.hours} + 1) = ${M.toFixed(4)}`);
    console.log(`P = (${U.toFixed(4)}^${AI_WEIGHTS.URGENCY}) × (${I.toFixed(4)}^${AI_WEIGHTS.IMPORTANCE}) × (${M.toFixed(4)}^${AI_WEIGHTS.MAGNITUDE}) = ${P.toFixed(6)}`);
    
    return { U, I, M, P };
}

/**
 * Export constants for testing and validation
 */
export const MATHEMATICAL_CONSTANTS = {
    FORMULA: "P = (U^Wu) × (I^Wi) × (M^Wm)",
    WEIGHTS: AI_WEIGHTS,
    LAMBDA: SCHEDULING_CONSTANTS.LAMBDA
};