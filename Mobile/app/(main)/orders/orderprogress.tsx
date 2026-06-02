import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useFocusEffect } from "expo-router";
import { useNavigation } from "@react-navigation/native";
import { orderService } from "@/src/services/order.service";
import useAndroidBackOverride from "@/src/hooks/useAndroidBackOverride";

interface OrderLog {
  id: number;
  status_name: string;
  remarks: string;
  performed_by_name: string | null;
  created_at: string;
  stage_name?: string | null;
}

interface ProgressLog extends OrderLog {
  stage_key: string;
  display_status_name: string;
  action_name: string | null;
  round_number: number;
}

const DONE_GREEN = "#52B760";
const DONE_LINE = "#84D58E";
const DONE_CARD = "#EAF9EC";
const DONE_BORDER = "#BFE6C4";
const REJECTED_RED = "#E25555";
const REJECTED_LINE = "#F1A3A3";
const REJECTED_CARD = "#FDECEC";
const REJECTED_BORDER = "#F3B6B6";
const PENDING_ORANGE = "#F59E0B";
const PENDING_LINE = "#F7C66B";
const PENDING_CARD = "#FFF5DF";
const PENDING_BORDER = "#F5D595";

const getOrdinalStageLabel = (position: number) => {
  const stageNumber = position + 1;
  const remainderTen = stageNumber % 10;
  const remainderHundred = stageNumber % 100;

  if (remainderTen === 1 && remainderHundred !== 11) {
    return `${stageNumber}st Level`;
  }
  if (remainderTen === 2 && remainderHundred !== 12) {
    return `${stageNumber}nd Level`;
  }
  if (remainderTen === 3 && remainderHundred !== 13) {
    return `${stageNumber}rd Level`;
  }
  return `${stageNumber}th Level`;
};

const normalizeText = (value: string | null | undefined) =>
  String(value || "").trim().toLowerCase();

const isRejectedStatus = (statusName: string) =>
  normalizeText(statusName).includes("reject");

const isCompletedStatus = (statusName: string) =>
  normalizeText(statusName) === "completed";

const isApprovalAction = (statusName: string) => {
  const normalizedStatus = normalizeText(statusName);
  return normalizedStatus === "approved" || normalizedStatus === "accepted";
};

const getStageKey = (log: OrderLog, previousStageKey?: string | null) => {
  const normalizedStageName = normalizeText(log.stage_name);
  const normalizedStatus = normalizeText(log.status_name);

  if (normalizedStageName.includes("rate")) {
    return "rate_approval";
  }

  if (normalizedStageName.includes("billing")) {
    return "billing";
  }

  if (normalizedStageName.includes("auditor")) {
    return "auditor_approval";
  }

  if (normalizedStageName === "completed") {
    return "completed";
  }

  if (normalizedStatus.includes("rate")) {
    return "rate_approval";
  }

  if (normalizedStatus.includes("billing") || normalizedStatus === "accepted by billing") {
    return "billing";
  }

  if (normalizedStatus.includes("auditor")) {
    return "auditor_approval";
  }

  if (isApprovalAction(normalizedStatus) && previousStageKey) {
    return previousStageKey;
  }

  if (isRejectedStatus(normalizedStatus)) {
    return previousStageKey || "rejected";
  }

  if (isCompletedStatus(normalizedStatus)) {
    return "completed";
  }

  return normalizedStatus;
};

const getDisplayStatusName = (stageKey: string, fallbackName: string) => {
  if (stageKey === "rate_approval") {
    return "Rate Approval";
  }

  if (stageKey === "billing") {
    return "Billing";
  }

  if (stageKey === "auditor_approval") {
    return "Auditor Approval";
  }

  if (stageKey === "completed") {
    return "Completed";
  }

  return fallbackName;
};

const buildProgressLogs = (logs: OrderLog[]): ProgressLog[] => {
  const groupedLogs: ProgressLog[] = [];
  let currentRound = 1;
  let previousWasRejected = false;

  logs.forEach((log) => {
    const previousLog = groupedLogs.length > 0 ? groupedLogs[groupedLogs.length - 1] : null;
    const previousStageKey = previousLog?.stage_key || null;
    const normalizedRawStatus = normalizeText(log.status_name);
    const isRejected = isRejectedStatus(normalizedRawStatus);

    if (previousWasRejected && !isRejected) {
      currentRound += 1;
    }

    const stageKey = getStageKey(log, previousStageKey);
    const displayStatusName = getDisplayStatusName(stageKey, log.status_name);
    const actionName =
      (stageKey === "rate_approval" && normalizedRawStatus !== "rate approval")
        || (stageKey === "billing" && normalizedRawStatus !== "billing")
        || (stageKey === "auditor_approval" && normalizedRawStatus !== "auditor approval")
        ? log.status_name
        : null;

    const progressLog: ProgressLog = {
      ...log,
      stage_key: stageKey,
      display_status_name: displayStatusName,
      action_name: actionName,
      round_number: currentRound,
    };

    if (
      previousLog
      && previousLog.stage_key === stageKey
      && previousLog.round_number === currentRound
    ) {
      groupedLogs[groupedLogs.length - 1] = progressLog;
    } else {
      groupedLogs.push(progressLog);
    }

    previousWasRejected = isRejected;
  });

  return groupedLogs;
};

export default function OrderProgressScreen() {
  const navigation = useNavigation();
  const { orderId, from } = useLocalSearchParams<{ orderId?: string; from?: string }>();
  const [logs, setLogs] = useState<OrderLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLogs = useCallback(async () => {
    if (!orderId) {
      setLogs([]);
      setLoading(false);
      return;
    }

    try {
      const response = await orderService.getOrderLogs(Number(orderId));
      setLogs(Array.isArray(response) ? response : []);
    } catch (error) {
      console.log("Error loading order logs:", error);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useFocusEffect(
    useCallback(() => {
      fetchLogs();
    }, [fetchLogs])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLogs();
    setRefreshing(false);
  }, [fetchLogs]);

  useAndroidBackOverride(
    useCallback(() => {
      if (!from || typeof from !== "string") {
        return false;
      }

      navigation.navigate(from as never);
      return true;
    }, [from, navigation]),
  );

  const formatDate = (value: string) => {
    try {
      return new Date(value).toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
    } catch {
      return value;
    }
  };

  const getReviewerText = (item: OrderLog) => {
    if (item.performed_by_name) {
      return String(item.performed_by_name).trim();
    }
    return "Awaiting action";
  };

  const getRemarksText = (item: OrderLog) => {
    return String(item.remarks || "").trim() || "No remarks";
  };

  const isRejectedLog = (item: ProgressLog) => {
    const combinedText = [
      item.status_name,
      item.stage_name,
      item.display_status_name,
      item.action_name,
      item.remarks,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return combinedText.includes("reject");
  };

  const progressLogs = buildProgressLogs(logs).filter((log) => log.stage_key !== "completed");

  const renderItem = ({ item, index }: { item: ProgressLog; index: number }) => {
    const isDone = Boolean(item.performed_by_name);
    const isRejected = isRejectedLog(item);
    const accent = isRejected ? REJECTED_RED : isDone ? DONE_GREEN : PENDING_ORANGE;
    const connectorColor = isRejected ? REJECTED_LINE : isDone ? DONE_LINE : PENDING_LINE;
    const cardColor = isRejected ? REJECTED_CARD : isDone ? DONE_CARD : PENDING_CARD;
    const borderColor = isRejected ? REJECTED_BORDER : isDone ? DONE_BORDER : PENDING_BORDER;
    const timelineIconName = isRejected ? "close" : isDone ? "checkmark" : "time-outline";
    const headerIconName = isRejected
      ? "close-circle"
      : isDone
        ? "checkmark-done-circle"
        : "time-outline";

    return (
      <View style={styles.timelineRow}>
        <View style={styles.leftColumn}>
          <View style={[styles.iconCircle, { backgroundColor: accent }]}>
            <Ionicons
              name={timelineIconName}
              size={15}
              color="#fff"
            />
          </View>
          {index !== progressLogs.length - 1 ? (
            <View style={[styles.connector, { backgroundColor: connectorColor }]} />
          ) : null}
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: cardColor,
              borderColor,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <Ionicons
              name={headerIconName}
              size={22}
              color={accent}
              style={styles.headerIcon}
            />
            <Text style={styles.statusText}>{item.display_status_name}</Text>
          </View>

          {!!item.action_name && (
            <View style={styles.detailRow}>
              <Ionicons
                name="sparkles-outline"
                size={18}
                color="#1E1E1E"
                style={styles.detailIcon}
              />
              <View style={styles.detailTextWrap}>
                <Text style={styles.detailLabel}>Action</Text>
                <Text style={styles.detailValue}>{item.action_name}</Text>
              </View>
            </View>
          )}

          <View style={styles.detailRow}>
            <Ionicons name="person-outline" size={18} color="#1E1E1E" style={styles.detailIcon} />
            <View style={styles.detailTextWrap}>
              <Text style={styles.detailLabel}>Reviewer</Text>
              <Text style={styles.detailValue}>{getReviewerText(item)}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="git-network-outline" size={18} color="#1E1E1E" style={styles.detailIcon} />
            <View style={styles.detailTextWrap}>
              <Text style={styles.detailLabel}>Stage</Text>
              <Text style={styles.detailValue}>{getOrdinalStageLabel(index)}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={18} color="#1E1E1E" style={styles.detailIcon} />
            <View style={styles.detailTextWrap}>
              <Text style={styles.detailLabel}>Timestamp</Text>
              <Text style={styles.detailValue}>{formatDate(item.created_at)}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons name="document-text-outline" size={18} color="#1E1E1E" style={styles.detailIcon} />
            <View style={styles.detailTextWrap}>
              <Text style={styles.detailLabel}>Remarks</Text>
              <Text style={styles.detailValue}>{getRemarksText(item)}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={DONE_GREEN} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* <View style={styles.hero}>
        <Text style={styles.heroTitle}>Order Status Timeline</Text>
      </View> */}

      <View style={styles.content}>
        <Text style={styles.title}>Order Progress</Text>
        <Text style={styles.subtitle}>Track your order through approval stages</Text>

        <FlatList
          data={progressLogs}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          alwaysBounceVertical
          contentContainerStyle={[styles.listContent, progressLogs.length === 0 && { flexGrow: 1 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[DONE_GREEN]}
              tintColor={DONE_GREEN}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>
                No progress found for this order.
              </Text>
            </View>
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F7FB",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#23262F",
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: "#6B7280",
    marginBottom: 18,
  },
  listContent: {
    paddingBottom: 28,
  },
  timelineRow: {
    flexDirection: "row",
    marginBottom: 18,
  },
  leftColumn: {
    width: 44,
    alignItems: "center",
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  connector: {
    width: 3,
    flex: 1,
    minHeight: 132,
    borderRadius: 999,
    marginTop: 4,
  },
  card: {
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    shadowColor: "#A7B0C0",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  headerIcon: {
    marginRight: 8,
  },
  statusText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
    color: "#1F2937",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 8,
  },
  detailIcon: {
    marginRight: 10,
    marginTop: 1,
  },
  detailTextWrap: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 1,
  },
  detailValue: {
    fontSize: 13,
    lineHeight: 18,
    color: "#4B5563",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
  },
});
