import { css } from "lit";

export const McAdminOverviewViewStyles = css`
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
    gap: 16px;
  }
  mc-stat-tile {
    --stat-value-size: clamp(26px, 3.2vw, 40px);
    --stat-detail-wrap: normal;
  }
  @media (max-width: 899px) {
    .tiles {
      gap: 12px;
    }
    mc-stat-tile {
      padding: 12px;
    }
  }
`;
