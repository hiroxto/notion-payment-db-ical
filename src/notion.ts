import type { Client } from "@notionhq/client";
import { z } from "zod";

const formatableTextScheme = z.array(
  z.object({
    type: z.string(),
    text: z.object({
      content: z.string(),
      link: z
        .object({
          url: z.url(),
        })
        .nullable(),
    }),
    plain_text: z.string(),
    href: z.url().nullable(),
  }),
);
const paymentDbScheme = z.object({
  object: z.string(),
  results: z.array(
    z.object({
      id: z.string(),
      properties: z.object({
        "Campaign Name": z.object({
          title: formatableTextScheme,
        }),
        Description: z.object({
          rich_text: formatableTextScheme,
        }),
        Date: z.object({
          formula: z.object({
            // 数式の元になる日付が空の行ではnullになる
            date: z
              .object({
                start: z.string(),
                end: z.string().nullable(),
              })
              .nullable(),
          }),
        }),
      }),
      url: z.url(),
    }),
  ),
});

export type PaymentPage = z.infer<typeof paymentDbScheme>["results"][number];

export const queryPaymentPages = async (notion: Client, dataSourceId: string): Promise<PaymentPage[]> => {
  const response = await notion.dataSources.query({
    data_source_id: dataSourceId,
    filter: {
      or: [
        {
          property: "Status",
          formula: {
            string: {
              equals: "開始前",
            },
          },
        },
        {
          property: "Status",
          formula: {
            string: {
              equals: "期間内",
            },
          },
        },
      ],
    },
    sorts: [
      {
        property: "Date",
        direction: "ascending",
      },
    ],
  });

  return paymentDbScheme.parse(response).results;
};
