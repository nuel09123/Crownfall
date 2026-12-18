import { chooseMove } from './ai'
self.onmessage = ({ data }) => self.postMessage(chooseMove(...data))
