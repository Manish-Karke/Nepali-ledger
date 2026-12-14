
export interface ConnectivityStatus {
    isConnected: boolean;
    isInternetReachable: boolean | null;
}

export interface ConnectivityRepository {
    getStatus(): Promise<ConnectivityStatus>;

    subscribe(
        listener: (status: ConnectivityStatus) => void,
    ): () => void;
}
