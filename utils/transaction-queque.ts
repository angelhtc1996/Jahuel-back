// Sistema de cola y contador para transacciones con callbacks
import dayjs from "dayjs";

interface TransactionTimer {
  transaction_id: string;
  startTime: Date;
  endTime: Date | null;
  isProcessing: boolean;
  attempts: number;
  lastChecked: Date;
  // Añadir callback para cuando se complete el tiempo
  onComplete?: (transaction_id: string) => Promise<void>;
}

class TransactionQueueManagerWithCallback {
  private static instance: TransactionQueueManagerWithCallback;
  private transactionTimers: Map<string, TransactionTimer> = new Map();
  private queue: string[] = [];
  private processingLimit = 5; // Número máximo de transacciones procesándose simultáneamente
  private checkInterval = 10000; // 10 segundos entre verificaciones de la cola
  private timeoutIds: Map<string, NodeJS.Timeout> = new Map(); // Almacenar los IDs de timeout
  private timeoutDuration = 30 * 60 * 1000; // 30 minutos en milisegundos

  private intervalId: NodeJS.Timeout | null = null;

  private constructor() {
    // Iniciar el procesamiento de la cola
    this.startQueueProcessor();
  }

  public static getInstance(): TransactionQueueManagerWithCallback {
    if (!TransactionQueueManagerWithCallback.instance) {
      TransactionQueueManagerWithCallback.instance =
        new TransactionQueueManagerWithCallback();
    }
    return TransactionQueueManagerWithCallback.instance;
  }

  /**
   * Añade una transacción a la cola o inicia su procesamiento
   * @param transaction_id ID de la transacción
   * @param onComplete Callback opcional que se ejecutará cuando se complete el tiempo
   * @returns Objeto con información sobre el estado de la transacción
   */
  public addTransaction(
    transaction_id: string,
    onComplete?: (transaction_id: string) => Promise<void>
  ): {
    isNew: boolean;
    isProcessing: boolean;
    position: number;
    timeRemaining: number | null;
  } {
    // Verificar si la transacción ya está siendo procesada
    if (this.transactionTimers.has(transaction_id)) {
      const timer = this.transactionTimers.get(transaction_id)!;

      // Si ya terminó, reiniciar el contador
      if (timer.endTime) {
        console.log(
          `Reiniciando contador para transaction_id: ${transaction_id}`
        );

        // Cancelar el timeout anterior si existe
        if (this.timeoutIds.has(transaction_id)) {
          clearTimeout(this.timeoutIds.get(transaction_id)!);
          this.timeoutIds.delete(transaction_id);
        }

        this.transactionTimers.set(transaction_id, {
          transaction_id,
          startTime: new Date(),
          endTime: null,
          isProcessing: true,
          attempts: timer.attempts + 1,
          lastChecked: new Date(),
          onComplete: onComplete || timer.onComplete,
        });

        // Programar nuevo timeout
        const timeoutId = setTimeout(async () => {
          await this.executeCallback(transaction_id);
          this.completeTransaction(transaction_id);
        }, this.timeoutDuration); // 30 minutos

        this.timeoutIds.set(transaction_id, timeoutId);

        return {
          isNew: false,
          isProcessing: true,
          position: 0,
          timeRemaining: this.timeoutDuration, // 30 minutos en milisegundos
        };
      }

      // Si está en proceso, actualizar la hora de última verificación
      timer.lastChecked = new Date();

      // Actualizar el callback si se proporciona uno nuevo
      if (onComplete) {
        timer.onComplete = onComplete;
      }

      // Calcular tiempo restante
      const elapsedMs = new Date().getTime() - timer.startTime.getTime();
      const remainingMs = Math.max(0, this.timeoutDuration - elapsedMs); // 30 minutos en milisegundos

      // Si está en la cola, obtener su posición
      const queuePosition = this.queue.indexOf(transaction_id);

      return {
        isNew: false,
        isProcessing: timer.isProcessing,
        position: queuePosition >= 0 ? queuePosition + 1 : 0,
        timeRemaining: timer.isProcessing ? remainingMs : null,
      };
    }

    // Es una nueva transacción
    console.log(`Nueva transacción recibida: ${transaction_id}`);

    // Verificar si podemos procesarla inmediatamente o debe ir a la cola
    const activeTransactions = Array.from(
      this.transactionTimers.values()
    ).filter((t) => t.isProcessing).length;

    if (activeTransactions < this.processingLimit) {
      // Podemos procesarla inmediatamente
      this.transactionTimers.set(transaction_id, {
        transaction_id,
        startTime: new Date(),
        endTime: null,
        isProcessing: true,
        attempts: 1,
        lastChecked: new Date(),
        onComplete,
      });

      console.log(`Iniciando contador para transaction_id: ${transaction_id}`);

      // Programar finalización después de 30 minutos
      const timeoutId = setTimeout(async () => {
        await this.executeCallback(transaction_id);
        this.completeTransaction(transaction_id);
      }, this.timeoutDuration); // 30 minutos

      this.timeoutIds.set(transaction_id, timeoutId);

      return {
        isNew: true,
        isProcessing: true,
        position: 0,
        timeRemaining: this.timeoutDuration, // 30 minutos en milisegundos
      };
    } else {
      // Debe ir a la cola
      this.queue.push(transaction_id);
      this.transactionTimers.set(transaction_id, {
        transaction_id,
        startTime: new Date(),
        endTime: null,
        isProcessing: false,
        attempts: 0,
        lastChecked: new Date(),
        onComplete,
      });

      console.log(
        `Transaction_id: ${transaction_id} añadido a la cola en posición ${this.queue.length}`
      );

      return {
        isNew: true,
        isProcessing: false,
        position: this.queue.length,
        timeRemaining: null,
      };
    }
  }

  /**
   * Ejecuta el callback asociado a una transacción
   * @param transaction_id ID de la transacción
   */
  private async executeCallback(transaction_id: string): Promise<void> {
    if (this.transactionTimers.has(transaction_id)) {
      const timer = this.transactionTimers.get(transaction_id)!;

      if (timer.onComplete) {
        try {
          console.log(
            `Ejecutando callback para transaction_id: ${transaction_id}`
          );
          await timer.onComplete(transaction_id);
          console.log(
            `Callback ejecutado con éxito para transaction_id: ${transaction_id}`
          );
        } catch (error) {
          console.error(
            `Error al ejecutar callback para transaction_id: ${transaction_id}:`,
            error
          );
        }
      }
    }
  }

  /**
   * Marca una transacción como completada
   * @param transaction_id ID de la transacción
   */
  public completeTransaction(transaction_id: string): void {
    if (this.transactionTimers.has(transaction_id)) {
      const timer = this.transactionTimers.get(transaction_id)!;
      timer.endTime = new Date();
      timer.isProcessing = false;

      // Cancelar el timeout si existe
      if (this.timeoutIds.has(transaction_id)) {
        clearTimeout(this.timeoutIds.get(transaction_id)!);
        this.timeoutIds.delete(transaction_id);
      }

      console.log(`Completada la transacción: ${transaction_id}`);

      // Procesar siguiente elemento de la cola
      this.processNextInQueue();
    }
  }

  /**
   * Obtiene información sobre una transacción
   * @param transaction_id ID de la transacción
   * @returns Información de la transacción o null si no existe
   */
  public getTransactionInfo(transaction_id: string): TransactionTimer | null {
    return this.transactionTimers.get(transaction_id) || null;
  }

  /**
   * Procesa el siguiente elemento de la cola
   */
  private processNextInQueue(): void {
    if (this.queue.length > 0) {
      const activeTransactions = Array.from(
        this.transactionTimers.values()
      ).filter((t) => t.isProcessing).length;

      if (activeTransactions < this.processingLimit) {
        const nextTransactionId = this.queue.shift()!;

        if (this.transactionTimers.has(nextTransactionId)) {
          const timer = this.transactionTimers.get(nextTransactionId)!;
          timer.isProcessing = true;
          timer.startTime = new Date(); // Reiniciar el contador
          timer.attempts += 1;

          console.log(
            `Procesando transaction_id de la cola: ${nextTransactionId}`
          );

          // Programar finalización después de 30 minutos
          const timeoutId = setTimeout(async () => {
            await this.executeCallback(nextTransactionId);
            this.completeTransaction(nextTransactionId);
          }, this.timeoutDuration); // 30 minutos

          this.timeoutIds.set(nextTransactionId, timeoutId);
        }
      }
    }
  }

  /**
   * Inicia el procesador de cola
   */
  private startQueueProcessor(): void {
    if (this.intervalId === null) {
      this.intervalId = setInterval(() => {
        this.processNextInQueue();
        this.cleanupOldTransactions();
      }, this.checkInterval);

      console.log("Iniciado el procesador de cola de transacciones");
    }
  }

  /**
   * Limpia transacciones antiguas para liberar memoria
   */
  private cleanupOldTransactions(): void {
    const now = new Date();
    const oneDayAgo = dayjs().subtract(1, "day").toDate();
    const twoHoursAgo = dayjs().subtract(2, "hour").toDate();

    // Usar Array.from para convertir las entradas del Map a un array que podemos iterar
    // sin necesidad de --downlevelIteration
    const transactionIds = Array.from(this.transactionTimers.keys());

    for (let i = 0; i < transactionIds.length; i++) {
      const id = transactionIds[i];
      const timer = this.transactionTimers.get(id)!;

      // Eliminar transacciones completadas hace más de un día
      if (timer.endTime && timer.endTime < oneDayAgo) {
        this.transactionTimers.delete(id);

        // Cancelar el timeout si existe
        if (this.timeoutIds.has(id)) {
          clearTimeout(this.timeoutIds.get(id)!);
          this.timeoutIds.delete(id);
        }

        console.log(`Eliminada transacción antigua: ${id}`);
        continue;
      }

      // Eliminar transacciones que no se han verificado en las últimas 2 horas
      if (timer.lastChecked < twoHoursAgo) {
        this.transactionTimers.delete(id);

        // Cancelar el timeout si existe
        if (this.timeoutIds.has(id)) {
          clearTimeout(this.timeoutIds.get(id)!);
          this.timeoutIds.delete(id);
        }

        // Si estaba en la cola, eliminarla también
        const queueIndex = this.queue.indexOf(id);
        if (queueIndex >= 0) {
          this.queue.splice(queueIndex, 1);
        }

        console.log(`Eliminada transacción inactiva: ${id}`);
      }
    }
  }

  /**
   * Obtiene estadísticas del sistema de cola
   */
  public getStats(): {
    activeTransactions: number;
    queueLength: number;
    totalTracked: number;
  } {
    // Usar un enfoque que no requiere --downlevelIteration
    let activeCount = 0;
    const transactionIds = Array.from(this.transactionTimers.keys());

    for (let i = 0; i < transactionIds.length; i++) {
      const timer = this.transactionTimers.get(transactionIds[i])!;
      if (timer.isProcessing) {
        activeCount++;
      }
    }

    return {
      activeTransactions: activeCount,
      queueLength: this.queue.length,
      totalTracked: this.transactionTimers.size,
    };
  }
}

// Exportar la instancia singleton
export const transactionQueueWithCallback =
  TransactionQueueManagerWithCallback.getInstance();
