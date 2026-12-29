/**
 * One chain for all world writes of this module, so trackers and stacks never overwrite each other.
 * @module tracker/write-queue
 */
export class WriteQueue {
  /** @type {Promise<unknown>} */
  static #chain = Promise.resolve();

  /**
   * Run a task after all earlier ones. A task must not queue another task and wait for it.
   * @template T
   * @param {() => Promise<T>} task
   * @returns {Promise<T>}
   */
  static run(task) {
    const promise = WriteQueue.#chain.then(task);
    WriteQueue.#chain = promise.catch(() => {});
    return promise;
  }
}
