
import NetInfo from '@react-native-community/netinfo';

import type {
    ConnectivityRepository,
    ConnectivityStatus,
} from '../../domain/repositories/ConnectivityRepository';

export class NetInfoConnectivityRepository
    implements ConnectivityRepository {

    async getStatus(): Promise<ConnectivityStatus> {
        const state = await NetInfo.fetch();

        return {
            isConnected: state.isConnected === true,
            isInternetReachable: state.isInternetReachable,
        };
    }

    subscribe(
        listener: (status: ConnectivityStatus) => void,
    ): () => void {
        return NetInfo.addEventListener((state) => {
            listener({
                isConnected: state.isConnected === true,
                isInternetReachable: state.isInternetReachable,
            });
        });
    }
}
