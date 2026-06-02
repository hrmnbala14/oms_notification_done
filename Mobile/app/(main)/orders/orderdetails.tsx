import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "@/constants/theme";
import StateWrapper from "@/src/components/common/StateWrapper";
import { orderService } from "@/src/services/order.service";
import { useAuth } from "@/src/context/AuthContext";
import useAndroidBackOverride from "@/src/hooks/useAndroidBackOverride";

const toNumber = (value: string | number | null | undefined): number =>
  typeof value === "number" ? value : parseFloat(String(value ?? "")) || 0;

const formatDisplayNumber = (value: string | number | null | undefined) => {
  const numericValue = toNumber(value);
  return Number.isInteger(numericValue)
    ? String(numericValue)
    : numericValue.toFixed(2).replace(/\.?0+$/, "");
};

const formatCurrencyAmount = (value: string | number | null | undefined) =>
  toNumber(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getItemSchemes = (item: any) => {
  const schemes = Array.isArray(item?.schemes) ? item.schemes : [];
  if (schemes.length) return schemes;
  if (item?.scheme_name || item?.scheme_id || toNumber(item?.qty_scheme) > 0) {
    return [
      {
        id: item.scheme_id ?? "legacy",
        scheme_id: item.scheme_id,
        scheme_name: item.scheme_name,
        scheme_qty: item.qty_scheme,
        qty_scheme: item.qty_scheme,
      },
    ];
  }
  return [];
};

const getSchemeQty = (scheme: any) =>
  toNumber(scheme?.scheme_qty ?? scheme?.qty_scheme ?? scheme?.qty);

export default function OrderDetailsScreen() {
  const { user } = useAuth();
  const userRole = user?.role?.toLowerCase() || "";
  const navigation = useNavigation();

  const { orderId, from } = useLocalSearchParams<{ orderId?: string; from?: string }>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userRole !== "billing") return;
    const parsedId = Number(Array.isArray(orderId) ? orderId[0] : orderId);
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: "/orders/create",
              params: {
                orderId: parsedId,
                mode: "edit",
                from: "orders/orderdetails",
                fromOrderId: parsedId,
              },
            })
          }
          style={{ marginRight: 16 }}
        >
          <Ionicons name="create-outline" size={24} color={COLORS.primary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, userRole, orderId]);

  const fetchOrder = useCallback(async (id: number, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setOrder(null);
      }
      setError(null);

      const res = await orderService.getorderdetailsbyid(id);
      console.log("Fetching details for order ID:", JSON.stringify(res));
      setOrder(res?.data || res);
    } catch (error) {
      console.error("Error fetching order details:", error);
      setError("Failed to load order details.");
      if (!isRefresh) {
        setOrder(null);
      }
    } finally {
      if (isRefresh) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const parsedOrderId = Number(Array.isArray(orderId) ? orderId[0] : orderId);
    if (!parsedOrderId) {
      setOrder(null);
      setLoading(false);
      return;
    }
    fetchOrder(parsedOrderId);
  }, [fetchOrder, orderId]);

  const itemsList = order?.items || order?.order_items || order?.orderItems || [];
  const parsedOrderId = Number(Array.isArray(orderId) ? orderId[0] : orderId);
  const subtotalAmount = toNumber(order?.total_amount);
  const calculatedTaxAmount = itemsList.reduce(
    (sum: number, item: any) =>
      sum + (toNumber(item?.total) * toNumber(item?.tax_rate)) / 100,
    0,
  );
  const grandTotalAmount =
    order?.grand_total ?? subtotalAmount + calculatedTaxAmount;
  const totalSubLabelText =
    calculatedTaxAmount > 0
      ? `Includes tax of ₹${formatCurrencyAmount(calculatedTaxAmount)}`
      : "Inclusive of tax amount";
  const onRefresh = useCallback(() => {
    if (!parsedOrderId) return;
    fetchOrder(parsedOrderId, true);
  }, [fetchOrder, parsedOrderId]);

  useAndroidBackOverride(
    useCallback(() => {
      if (!from || typeof from !== "string") {
        return false;
      }

      navigation.navigate(from as never);
      return true;
    }, [from, navigation]),
  );

  return (
    <StateWrapper loading={loading} error={error} onRetry={() => fetchOrder(parsedOrderId)}>
      {loading && !order ? (
        <View style={styles.loader} />
      ) : !order ? (
        <View style={styles.loader}>
          <Text>Order not found</Text>
        </View>
      ) : (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[COLORS.primary]}
          tintColor={COLORS.primary}
        />
      }
    >
      {/* ===== Header ===== */}
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}>
        <Text style={styles.orderNo}>{order.order_number}</Text>
        <Text style={styles.party}>
          {order.card_name}
          {order.party_state ? `  ·  ${order.party_state}` : ""}
        </Text>

      </LinearGradient>

      {/* ===== Order Info ===== */}
      <View style={styles.card}>
        <SectionTitle icon="information-circle-outline" title="Order Info" />

        <InfoRow label="Party State" value={order.party_state} />
        <InfoRow label="Punched By" value={order.created_by_name} />
        <InfoRow label="Delivery Date" value={order.delivery_date} />
        <InfoRow label="PO Number" value={order.po_number} />
        <InfoRow label="Bill To" value={order.bill_to_address} />
        <InfoRow label="Ship To" value={order.ship_to_address} />
      </View>

      {/* ===== Items ===== */}
      <View style={styles.card}>
        <SectionTitle
          icon="cube-outline"
          title={`Items (${order.items_count || itemsList.length})`}
        />

        <FlatList
          data={itemsList}
          keyExtractor={(i) => i.id.toString()}
          scrollEnabled={false}
          renderItem={({ item }) => {
            const bp = parseFloat(item.basic_price) || 0;
            const mp = parseFloat(item.market_price) || 0;
            const isFlagged = mp > 0 && mp < bp;
            const itemLtrs = formatDisplayNumber(item.ltrs);
            const itemSchemes = getItemSchemes(item);
            const totalSchemeQty = itemSchemes.reduce(
              (sum: number, scheme: any) => sum + getSchemeQty(scheme),
              0,
            );
            const totalLtrs = formatDisplayNumber(
              toNumber(item.ltrs) + totalSchemeQty,
            );

            return (
            <View style={[styles.itemRow, isFlagged && styles.flaggedItem]}>

              <View style={{ flex: 1 }}>

                <InfoRow label="Item Name" value={item.item_name} />
                <InfoRow label="Item Code" value={item.item_code} />
                <InfoRow label="Basic Price" value={`₹${item.basic_price}`} />
                <InfoRow label="Market Price" value={`₹${item.market_price}`} highlight={isFlagged} />
                <InfoRow label="Boxes" value={item.boxes} />
                <InfoRow label="PCS/Case" value={item.pcs} />
                <InfoRow label="Total PCS" value={item.qty} />
                <InfoRow label="Item Ltrs" value={itemLtrs} />
                <InfoRow label="Total Ltrs" value={totalLtrs} bold />
                <InfoRow label="Total" value={`₹${item.total}`} />
                {false && !!item.scheme_name && (
                  <View style={styles.schemeBadge}>
                    <Ionicons name="pricetag-outline" size={13} color="#7C3AED" />
                    <Text style={styles.schemeBadgeText}>
                      {item.scheme_name}
                      {item.qty_scheme > 0 ? `  ·  Qty: ${item.qty_scheme}` : ""}
                    </Text>
                  </View>
                )}

                {itemSchemes.map((scheme: any, index: number) => (
                  <View
                    key={`${scheme.id ?? scheme.scheme_id ?? scheme.scheme_name}-${index}`}
                    style={styles.schemeBadge}
                  >
                    <Ionicons name="pricetag-outline" size={13} color="#7C3AED" />
                    <Text style={styles.schemeBadgeText}>
                      {scheme.scheme_name || scheme.scheme_id || `Scheme ${index + 1}`}
                      {getSchemeQty(scheme) > 0 ? ` - Qty: ${formatDisplayNumber(getSchemeQty(scheme))}` : ""}
                    </Text>
                  </View>
                ))}

              </View>

              {/* <View style={styles.priceWrap}>
                <Text style={styles.price}>₹{item.market_price}</Text>
                <Text style={styles.lineTotal}>₹{item.total}</Text>
              </View> */}

            </View>
          );
          }}
        />
      </View>

      {/* ===== Total ===== */}
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.totalCard}
      >
        <View style={styles.totalInfo}>
          <Text style={styles.totalLabel}>Grand Total</Text>
          <Text style={styles.totalSubLabel}>{totalSubLabelText}</Text>
        </View>
        <View style={styles.totalAmountWrap}>
          <Text style={styles.totalValue}>₹{formatCurrencyAmount(grandTotalAmount)}</Text>
          <Text style={styles.totalAmountHint}>Final payable</Text>
        </View>
      </LinearGradient>
    </ScrollView>
      )}
    </StateWrapper>
  );
}

/* ---------------- Components ---------------- */

const SectionTitle = ({ icon, title }: any) => (
  <View style={styles.sectionTitleRow}>
    <Ionicons name={icon} size={18} color={COLORS.primary} />
    <Text style={styles.sectionTitle}>{title}</Text>
  </View>
);

const InfoRow = ({ label, value, highlight, bold }: any) =>
  value ? (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, bold && styles.boldInfoText]}>{label}</Text>
      <Text
        style={[
          styles.infoValue,
          bold && styles.boldInfoText,
          highlight && { color: COLORS.error, fontWeight: "800" },
        ]}
      >
        {value}
      </Text>
    </View>
  ) : null;

/* ---------------- Styles ---------------- */

const styles = StyleSheet.create({
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 10,
  },

  infoLabel: {
    width: 110, // keeps alignment clean
    fontSize: 13,
    color: COLORS.black,
  },

  infoColon: {
    marginHorizontal: 4,
    color: COLORS.textLight,
  },

  infoValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  boldInfoText: {
    fontWeight: "800",
  },
  container: { flex: 1, backgroundColor: "#F4F6FA" },

  loader: { flex: 1, justifyContent: "center", alignItems: "center" },

  header: {
    padding: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },

  orderNo: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
  },

  party: {
    color: "#fff",
    opacity: 0.9,
    marginTop: 4,
  },

  card: {
    backgroundColor: "#fff",
    margin: 16,
    marginBottom: 0,
    borderRadius: 18,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },

  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 6,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  itemRow: {
    flexDirection: "row",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },

  flaggedItem: {
    backgroundColor: "#FFF3F3",
    borderLeftWidth: 3,
    borderLeftColor: COLORS.error,
    paddingLeft: 10,
    borderRadius: 6,
  },

  itemName: { fontWeight: "700", fontSize: 14 },

  itemCode: { fontSize: 12, color: COLORS.textLight },

  itemQty: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },

  priceWrap: { alignItems: "flex-end" },

  price: { fontWeight: "700", fontSize: 14 },

  lineTotal: { fontSize: 12, color: COLORS.textLight },

  totalCard: {
    margin: 16,
    borderRadius: 20,
    padding: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },

  totalInfo: {
    flex: 1,
    paddingRight: 16,
  },
  totalLabel: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  totalSubLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  totalAmountWrap: {
    alignItems: "flex-end",
  },
  totalValue: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  totalAmountHint: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
  },

  schemeBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F3FF",
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignSelf: "flex-start",
    marginTop: 6,
    gap: 5,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  schemeBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7C3AED",
  },
});
